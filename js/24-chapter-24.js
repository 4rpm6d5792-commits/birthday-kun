
/* flip-book controller: one chapter per screen — buttons + dots + swipe + keys + unified lifecycle + lazy media & WebGL isolation. */
(function () {
  "use strict";
  try {
  var pages = Array.prototype.slice.call(document.querySelectorAll(".int-chapter"));
  var PAGE_COUNT = pages.length;
  var PAGE_LABELS = ["示例文字","示例文字","章节示例","示例标题","占位标题","占位标题","场景示例","示例标题","场景示例","章节示例","场景示例","示例标题","示例文字"];
  var cur = 0;
  var dotsWrap = document.getElementById("flipDots");
  var countEl = document.getElementById("flipCount");
  var prevBtn = document.getElementById("flipPrev");
  var nextBtn = document.getElementById("flipNext");

  var reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var visitedChapters = {};
  var enterTimers = {};

  function isLocked() {
    return false;
  }

  function isModalOpen() {
    var lb = document.getElementById("lightbox");
    var m03 = document.getElementById("p03FlipModal");
    var m11 = document.getElementById("p11Modal");
    var plb = document.getElementById("photoLightbox");
    return Boolean((lb && lb.classList.contains("open")) || (m03 && m03.open) || (m11 && !m11.hidden) || (plb && !plb.hidden));
  }

  function clearChapterEntrance(sec) {
    if (!sec || sec.id === "p11") return;
    if (enterTimers[sec.id]) {
      clearTimeout(enterTimers[sec.id]);
      delete enterTimers[sec.id];
    }
    sec.classList.remove("ch-enter-full", "ch-enter-fast");
  }

  function playChapterEntrance(sec) {
    if (!sec || sec.id === "p11") return;
    clearChapterEntrance(sec);
    if (reducedMotion) return;
    var isFirst = !visitedChapters[sec.id];
    visitedChapters[sec.id] = true;
    var cls = isFirst ? "ch-enter-full" : "ch-enter-fast";
    void sec.offsetWidth;
    sec.classList.add(cls);
    enterTimers[sec.id] = setTimeout(function () {
      delete enterTimers[sec.id];
      sec.classList.remove("ch-enter-full", "ch-enter-fast");
    }, isFirst ? 2650 : 1250);
  }
  window.__playChapterEntrance = playChapterEntrance;

  function callHook(id, name) {
    var hooks = window.__chapterHooks;
    if (hooks && hooks[id] && typeof hooks[id][name] === "function") {
      try { hooks[id][name](); } catch (e) {}
    }
  }

  function setClasses(i) {
    pages.forEach(function (p, k) {
      p.classList.toggle("active", k === i);
      p.classList.toggle("before", k < i);
      p.classList.toggle("after", k > i);
      p.classList.toggle("in-view", k === i);
    });
  }
  function updateNav() {
    if (dotsWrap) {
      Array.prototype.forEach.call(dotsWrap.children, function (d, k) {
        if (d.tagName === "BUTTON") d.setAttribute("aria-current", k === cur ? "true" : "false");
      });
    }
    if (countEl) countEl.textContent = "示例标题 " + (cur + 1) + " / " + PAGE_COUNT + " 场景示例";
    if (prevBtn) prevBtn.disabled = cur === 0;
    if (nextBtn) {
      var isLast = cur === PAGE_COUNT - 1;
      nextBtn.disabled = isLast;
      nextBtn.setAttribute("aria-label", isLast ? "已是最后一页" : "下一页");
    }
  }

  function syncMedia(activeIdx, prevIdx) {
    try {
      if (window.__loadChapterMedia && pages[activeIdx]) {
        window.__loadChapterMedia(pages[activeIdx]);
      }
      if (window.__unloadChapterMedia && prevIdx !== activeIdx && pages[prevIdx]) {
        window.__unloadChapterMedia(pages[prevIdx], false);
      }
    } catch (e) {}
  }

  var preloadTimer = 0;
  var HEAVY_THREE_CHAPTERS = { p07: true, p09: true };

  function ensureAndPreload(idx) {
    try {
      if (preloadTimer) {
        clearTimeout(preloadTimer);
        preloadTimer = 0;
      }
      var targetId = pages[idx] ? pages[idx].id : null;
      var readyPr = (window.__ensureChapterLoaded && targetId)
        ? window.__ensureChapterLoaded(targetId).catch(function () {})
        : Promise.resolve();
      /* Wait until current chapter script finishes + brief grace so active chapter media grabs bandwidth first */
      readyPr.then(function () {
        if (cur !== idx) return;
        preloadTimer = setTimeout(function () {
          preloadTimer = 0;
          if (cur !== idx || !window.__preloadChapter) return;
          var nextMode = (window.__isSlowConnection && window.__isSlowConnection()) ? "meta" : "auto";
          if (pages[idx + 1]) window.__preloadChapter(pages[idx + 1].id, nextMode);
          if (pages[idx + 2] && (pages[idx + 2].id === "p08" || pages[idx + 2].id === "p10" || pages[idx + 2].id === "p13")) {
            window.__preloadChapter(pages[idx + 2].id, "meta");
          }
          if (pages[idx - 1] && !HEAVY_THREE_CHAPTERS[pages[idx - 1].id]) {
            window.__preloadChapter(pages[idx - 1].id, "meta");
          }
        }, 350);
      });
    } catch (e) {}
  }

  function goToPage(i) {
    if (isLocked()) return;
    i = Math.max(0, Math.min(PAGE_COUNT - 1, i));
    var prev = cur;
    if (i === prev) {
      if (window.__scheduleChapterVisibility) window.__scheduleChapterVisibility(pages, i, i);
      setClasses(i);
      syncMedia(i, i);
      ensureAndPreload(i);
      updateNav();
      return;
    }
    if (pages[prev]) {
      clearChapterEntrance(pages[prev]);
      callHook(pages[prev].id, "leave");
      if (pages[prev].id === "p06" && document.body) {
        document.body.classList.remove("wish-kb-open");
      }
    }
    cur = i;
    if (window.__scheduleChapterVisibility) window.__scheduleChapterVisibility(pages, i, prev);
    setClasses(i);
    if (pages[i] && !matchMedia('(pointer:coarse)').matches) void pages[i].offsetWidth;
    syncMedia(i, prev);
    if (pages[i]) pages[i].scrollTop = 0;
    try {
      if (document.body) { document.body.scrollLeft = 0; document.body.scrollTop = 0; }
      if (document.documentElement) { document.documentElement.scrollLeft = 0; document.documentElement.scrollTop = 0; }
      if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    } catch (e) {}
    updateNav();
    ensureAndPreload(i);
    if (!document.hidden && pages[i]) {
      playChapterEntrance(pages[i]);
      callHook(pages[i].id, "enter");
    }
  }
  window.arrive = goToPage;window.__flipGoTo = i=>window.fromBook(i);

  
  pages.forEach(function (sec) {
    sec.addEventListener("contentvisibilityautostatechange", function (ev) {
      if (ev && ev.skipped && !sec.classList.contains("active")) {
        clearChapterEntrance(sec);
        callHook(sec.id, "leave");
      }
    });
  });

  if (dotsWrap) {
    for (var k = 0; k < PAGE_COUNT; k++) {
      (function (idx) {
        var d = document.createElement("button");
        d.type = "button";
        d.setAttribute("role", "tab");
        d.setAttribute("aria-label", "示例标题 " + (idx + 1) + " 示例标题" + PAGE_LABELS[idx]);
        d.addEventListener("click", function () { goToPage(idx); });
        dotsWrap.appendChild(d);
      })(k);
    }
  }
  if (prevBtn) prevBtn.addEventListener("click", function () { goToPage(cur - 1); });
  if (nextBtn) nextBtn.addEventListener("click", function () { goToPage(cur + 1); });

  window.addEventListener("pageshow", function (ev) {
    if (ev && ev.persisted && !isLocked()) {
      var sec = pages[cur];
      setClasses(cur);
      if (window.__scheduleChapterVisibility) window.__scheduleChapterVisibility(pages, cur, cur);
      if (sec) {
        if (window.__loadChapterMedia) window.__loadChapterMedia(sec);
        callHook(sec.id, "enter");
      }
      updateNav();
    }
  });
  document.addEventListener("visibilitychange", function () {
    if (isLocked()) return;
    var sec = pages[cur];
    if (!sec) return;
    if (document.hidden) callHook(sec.id, "leave");
    else {
      if (window.__loadChapterMedia) window.__loadChapterMedia(sec);
      callHook(sec.id, "enter");
    }
  });
  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    if (isLocked()) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var sec = pages[cur];
      if (sec) callHook(sec.id, "resize");
    }, 150);
  });

  /* swipe: ignore gestures on interactive/drag surfaces or while modals are open */
  
  pages.forEach(function (sec, idx) {
    if (idx === 0) return;
    sec.querySelectorAll("canvas").forEach(function (cv) {
      cv.width = 0;
      cv.height = 0;
    });
  });

  function schedulePostCoverWarmup() {
    setTimeout(function () {
      if (typeof window.__bootPostCoverScripts === "function") {
        window.__bootPostCoverScripts();
      }
    }, 340);
    setTimeout(function () {
      if (cur === 0 && window.__preloadChapter && pages[1]) {
        window.__preloadChapter(pages[1].id);
      }
    }, 4500);
  }

  function revealFirstChapter() {
    cur = 0;
    setClasses(0);
    if (window.__scheduleChapterVisibility) window.__scheduleChapterVisibility(pages, 0, 0);
    syncMedia(0, 0);
    updateNav();
    if (!document.hidden && pages[0]) {
      playChapterEntrance(pages[0]);
      callHook(pages[0].id, "enter");
    }
    schedulePostCoverWarmup();
  }
  window.__revealCoverAfterUnlock = revealFirstChapter;

  setClasses(0);
  if (window.__scheduleChapterVisibility) window.__scheduleChapterVisibility(pages, 0, 0);
  syncMedia(0, 0);
  updateNav();
  if (!isLocked() && !document.hidden && pages[0]) {
    playChapterEntrance(pages[0]);
    callHook(pages[0].id, "enter");
  }
  schedulePostCoverWarmup();
  } catch (e) {}
})();
