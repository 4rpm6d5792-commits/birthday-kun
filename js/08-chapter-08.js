

(function () {
  try {
    var BLANK_GIF = 'assets/img-d40fa7f401.gif';
    var hooks = {};
    var activeWebGL = {};
    var unloadTimers = {};
    var leaveTimers = {};
    var sharedAudioCtx = null;

    window.__getAudioContext = function () {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!sharedAudioCtx) sharedAudioCtx = new AC();
        if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume();
        return sharedAudioCtx;
      } catch (e) {
        return null;
      }
    };

    function disposeMaterial(mat) {
      if (!mat) return;
      if (Array.isArray(mat)) {
        for (var i = 0; i < mat.length; i++) disposeMaterial(mat[i]);
        return;
      }
      var texKeys = [
        'map', 'alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap',
        'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap',
        'specularMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap',
        'sheenColorMap', 'sheenRoughnessMap', 'transmissionMap', 'thicknessMap'
      ];
      for (var k = 0; k < texKeys.length; k++) {
        var tex = mat[texKeys[k]];
        if (tex && typeof tex.dispose === 'function') {
          try { tex.dispose(); } catch (e) {}
        }
      }
      if (typeof mat.dispose === 'function') {
        try { mat.dispose(); } catch (e) {}
      }
    }

    window.__disposeThreeResources = function (opts) {
      if (!opts) return;
      var scene = opts.scene;
      var renderer = opts.renderer;
      var extras = opts.extras;
      if (scene && typeof scene.traverse === 'function') {
        try {
          scene.traverse(function (obj) {
            if (obj.geometry && typeof obj.geometry.dispose === 'function') {
              try { obj.geometry.dispose(); } catch (e) {}
            }
            if (obj.material) disposeMaterial(obj.material);
          });
        } catch (e) {}
        try {
          if (scene.environment && typeof scene.environment.dispose === 'function') scene.environment.dispose();
          if (scene.background && typeof scene.background.dispose === 'function') scene.background.dispose();
          scene.environment = null;
          scene.background = null;
        } catch (e) {}
      }
      if (Array.isArray(extras)) {
        for (var i = 0; i < extras.length; i++) {
          if (extras[i] && typeof extras[i].dispose === 'function') {
            try { extras[i].dispose(); } catch (e) {}
          }
        }
      }
      if (renderer) {
        try {
          if (renderer.domElement) renderer.domElement.__webglDisposed = true;
        } catch (e) {}
        try {
          if (renderer.renderLists && typeof renderer.renderLists.dispose === 'function') {
            renderer.renderLists.dispose();
          }
        } catch (e) {}
        try {
          if (typeof renderer.dispose === 'function') renderer.dispose();
        } catch (e) {}
        try {
          if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
        } catch (e) {}
        try {
          var dom = renderer.domElement;
          if (dom) {
            dom.width = 0;
            dom.height = 0;
          }
        } catch (e) {}
      }
    };

    
    window.__trackWebGL = function (id, disposeFn) {
      Object.keys(activeWebGL).forEach(function (otherId) {
        if (otherId !== id && typeof activeWebGL[otherId] === 'function') {
          var fn = activeWebGL[otherId];
          delete activeWebGL[otherId];
          try { fn(); } catch (e) {}
        }
      });
      activeWebGL[id] = disposeFn;
    };
    window.__untrackWebGL = function (id) {
      delete activeWebGL[id];
    };
    window.__getActiveWebGLCount = function () {
      return Object.keys(activeWebGL).length;
    };

    
    window.__replaceCanvas = function (oldCanvas) {
      if (!oldCanvas || !oldCanvas.parentNode) return oldCanvas;
      var fresh = document.createElement('canvas');
      if (oldCanvas.id) fresh.id = oldCanvas.id;
      if (oldCanvas.className) fresh.className = oldCanvas.className;
      var attrs = ['aria-hidden', 'aria-label', 'role', 'style'];
      for (var i = 0; i < attrs.length; i++) {
        var val = oldCanvas.getAttribute(attrs[i]);
        if (val !== null) fresh.setAttribute(attrs[i], val);
      }
      fresh.width = 0;
      fresh.height = 0;
      oldCanvas.width = 0;
      oldCanvas.height = 0;
      oldCanvas.parentNode.replaceChild(fresh, oldCanvas);
      return fresh;
    };

    window.__clearAndShrinkCanvas = function (cv, ctx) {
      if (!cv) return;
      try {
        if (ctx) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, cv.width, cv.height);
        }
      } catch (e) {}
      try {
        cv.width = 0;
        cv.height = 0;
      } catch (e) {}
    };

    function stashLazySrc(img) {
      if (!img) return null;
      var pkey = img.getAttribute('data-photo-key');
      if (pkey && window.__resolvePhoto) {
        var resolved = window.__resolvePhoto(pkey);
        if (resolved) return resolved;
      }
      var lazy = img.getAttribute('data-lazy-src');
      if (lazy) return lazy;
      var curSrc = img.getAttribute('src');
      if (curSrc && curSrc.indexOf('data:image/jpeg') === 0) {
        img.setAttribute('data-lazy-src', curSrc);
        return curSrc;
      }
      return null;
    }

    function loadImg(img, src) {
      if (!img || !src) return;
      if (img.getAttribute('src') !== src) {
        img.style.display = '';
        img.setAttribute('src', src);
        if (typeof img.decode === 'function') {
          try { img.decode().catch(function () {}); } catch (e) {}
        }
      }
    }

    function releaseImg(img) {
      if (!img) return;
      if (!img.getAttribute('data-photo-key')) stashLazySrc(img);
      try {
        img.setAttribute('src', BLANK_GIF);
        img.removeAttribute('src');
      } catch (e) {}
    }

    function isReducedMotion() {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function isSlowConnection() {
      try {
        var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        if (!conn) return false;
        if (conn.saveData) return true;
        var et = conn.effectiveType || '';
        if (et === 'slow-2g' || et === '2g' || et === '3g') return true;
        if (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 1.5) return true;
      } catch (e) {}
      return false;
    }

    function ensureVideoAttrs(v) {
      if (!v) return;
      v.muted = true;
      v.defaultMuted = true;
      v.loop = true;
      v.playsInline = true;
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.setAttribute('x5-playsinline', '');
      v.setAttribute('x5-video-player-type', 'h5-page');
      v.setAttribute('x5-video-orientation', 'portrait');
    }

    function restoreVideoPoster(v, preloadImg) {
      if (!v) return;
      var dp = v.getAttribute('data-poster');
      if (dp && !v.getAttribute('poster')) {
        v.setAttribute('poster', dp);
      }
      if (preloadImg) {
        var pu = v.getAttribute('poster') || dp;
        if (pu && !v.__posterWarmed) {
          v.__posterWarmed = true;
          try {
            var pi = new Image();
            pi.decoding = 'async';
            pi.src = pu;
          } catch (e) {}
        }
      }
    }

    function bindEarlyVideoHooks(v, chId) {
      if (!v || v.__earlyHookBound) return;
      v.__earlyHookBound = true;
      function onEarlyReady() {
        if (v.classList.contains('p01-bg-video') || v.classList.contains('p08-bg-video') || v.classList.contains('p13-bg-video')) {
          v.classList.add('is-ready');
        }
        if (window.__isChapterActive && window.__isChapterActive(chId)) {
          if (!isReducedMotion() && !v.__userPaused && v.paused) {
            try {
              v.muted = true;
              var pr = v.play();
              if (pr && pr.catch) pr.catch(function () {});
            } catch (e) {}
          }
        } else if (!v.paused) {
          try { v.pause(); } catch (e) {}
        }
      }
      v.addEventListener('loadeddata', onEarlyReady);
      v.addEventListener('canplay', onEarlyReady);
      v.addEventListener('playing', function () {
        if (v.classList.contains('p01-bg-video') || v.classList.contains('p08-bg-video') || v.classList.contains('p13-bg-video')) {
          v.classList.add('is-ready');
        }
      });
    }

    function hydrateChapterVideos(sec, opts) {
      if (!sec||sec.id==='p08'||sec.id==='p10') return;
      opts = opts || {};
      var chId = sec.id;
      var vids = sec.querySelectorAll('video[data-src], video[data-poster]');
      var reduced = isReducedMotion();
      var desiredPreload = opts.mode === 'meta' ? 'metadata' : 'auto';
      for (var i = 0; i < vids.length; i++) {
        var v = vids[i];
        restoreVideoPoster(v, true);
        ensureVideoAttrs(v);
        if (reduced) {
          v.removeAttribute('autoplay');
          continue;
        }
        var ds = v.getAttribute('data-src');
        if (!ds) continue;
        bindEarlyVideoHooks(v, chId);
        v.removeAttribute('loading');
        var curSrc = v.getAttribute('src') || '';
        if (!curSrc) {
          v.preload = desiredPreload;
          v.src = ds;
          try { v.load(); } catch (e) {}
        } else if (opts.autoplay) {
          if (v.preload !== 'auto') v.preload = 'auto';
          /* Recover if Safari ignored/suspended an earlier offscreen preload or hit a transient error */
          if (v.error || v.networkState === 3 || v.networkState === 0 || (v.networkState === 1 && v.readyState === 0)) {
            v.src = ds;
            try { v.load(); } catch (e) {}
          }
        }
        if (opts.autoplay && !v.__userPaused) {
          if (v.readyState >= 2 && (v.classList.contains('p08-bg-video') || v.classList.contains('p13-bg-video'))) {
            v.classList.add('is-ready');
          }
          try {
            v.muted = true;
            var pr = v.play();
            if (pr && pr.catch) pr.catch(function () {});
          } catch (e) {}
        } else if (!opts.autoplay && (!window.__isChapterActive || !window.__isChapterActive(chId))) {
          if (!v.paused) {
            try { v.pause(); } catch (e) {}
          }
        }
      }
    }

    window.__isSlowConnection = isSlowConnection;
    window.__preloadChapterVideo = function (id, mode) {
      var sec = id ? document.getElementById(id) : null;
      if (!sec) return;
      var effectiveMode = (mode === 'meta' || isSlowConnection()) ? 'meta' : 'auto';
      hydrateChapterVideos(sec, { autoplay: false, mode: effectiveMode });
    };

    window.__loadChapterMedia = function (sec) {
      if (!sec) return;
      var id = sec.id;
      if (unloadTimers[id]) {
        clearTimeout(unloadTimers[id]);
        delete unloadTimers[id];
      }
      var imgs = sec.querySelectorAll('img[data-lazy-src], img[data-photo-key], img.ch-art-img, img#p03PostcardArt');
      for (var i = 0; i < imgs.length; i++) {
        if (imgs[i].classList.contains('ch-art-img') && id!=='p03') continue;
        var src = stashLazySrc(imgs[i]);
        if (src) loadImg(imgs[i], src);
      }
      if (id === 'p03') {
        var p03Art = document.getElementById('p03PostcardArt');
        var p03Reuse = sec.querySelector('.ch-art-img[data-reuse-src="p03"]');
        var p03Src = stashLazySrc(p03Art);
        if (p03Reuse && p03Src) loadImg(p03Reuse, p03Src);
      }
      /* Immediately hydrate & start primary chapter video synchronously inside navigation gesture (p01 keeps its 120ms cover first-paint defer) */
      if (id !== 'p01') {
        hydrateChapterVideos(sec, { autoplay: true, mode: 'auto' });
      }
    };

    window.__unloadChapterMedia = function (sec, immediate) {
      if (!sec) return;
      var id = sec.id;
      if (unloadTimers[id]) {
        clearTimeout(unloadTimers[id]);
        delete unloadTimers[id];
      }
      if (!sec.classList.contains('active')) {
        var vids = sec.querySelectorAll('video');
        for (var vi = 0; vi < vids.length; vi++) {
          if (!vids[vi].paused) {
            try { vids[vi].pause(); } catch (e) {}
          }
        }
      }
      function doRelease() {
        delete unloadTimers[id];
        if (sec.classList.contains('active')) return;
        var imgs = sec.querySelectorAll('img[data-lazy-src], img[data-photo-key], img.ch-art-img, img#p03PostcardArt');
        for (var i = 0; i < imgs.length; i++) {
          releaseImg(imgs[i]);
        }
      }
      if (immediate) doRelease();
      else unloadTimers[id] = setTimeout(doRelease, 480);
    };

    window.__scheduleChapterVisibility = function (pages, activeIndex, prevIndex) {
      for (var k = 0; k < pages.length; k++) {
        (function (sec, idx) {
          var id = sec.id;
          if (leaveTimers[id]) {
            clearTimeout(leaveTimers[id]);
            delete leaveTimers[id];
          }
          if (idx === activeIndex) {
            sec.classList.remove('is-settled-hidden');
            sec.classList.remove('is-leaving');
          } else if (idx === prevIndex && prevIndex !== activeIndex) {
            sec.classList.remove('is-settled-hidden');
            sec.classList.add('is-leaving');
            leaveTimers[id] = setTimeout(function () {
              delete leaveTimers[id];
              if (!sec.classList.contains('active')) {
                sec.classList.remove('is-leaving');
                sec.classList.add('is-settled-hidden');
              }
            }, 460);
          } else {
            sec.classList.remove('is-leaving');
            sec.classList.add('is-settled-hidden');
          }
        })(pages[k], k);
      }
    };

    window.__registerChapter = function (id, h) {
      hooks[id] = h || {};
      var el = document.getElementById(id);
      if (el && el.classList.contains('active') && !document.hidden && !document.body.classList.contains('is-locked')) {
        if (typeof h.enter === 'function') {
          try { h.enter(); } catch (e) {}
        }
      }
    };
    window.__chapterHooks = hooks;
    window.__isChapterActive = function (id) {
      if (document.hidden || document.body.classList.contains('is-locked')) return false;
      var el = document.getElementById(id);
      return !!(el && el.classList.contains('active'));
    };
    window.__setModalOpen = function (open) {
      document.body.classList.toggle('modal-open', !!open);
    };

    
    var LAZY_CHAPTER_SCRIPTS = {
      p02: ['js/12-chapter-12.js?v=ef110337'],
      p03: ['js/04-lib-confetti.js?v=4ce57349', 'js/13-chapter-13.js?v=35f77e8c84'],
      p04: ['js/14-chapter-14.js?v=02b0ad45'],
      p05: ['js/15-chapter-15.js?v=21dd2e13b0'],
      p06: ['js/04-lib-confetti.js?v=4ce57349', 'js/26-wish-capsule.js?v=5d85959c'],
      p07: [
        'js/02-lib-gsap.js?v=962ad47c',
        'js/17-chapter-17.js?v=0b42b170'
      ],
      p08: ['js/04-lib-confetti.js?v=4ce57349', 'js/18-chapter-18.js?v=aa048d8b'],
      p09: [],
      p10: ['js/04-lib-confetti.js?v=4ce57349', 'js/20-chapter-20.js?v=3e21f9cb5c4a'],
      p11: ['js/04-lib-confetti.js?v=4ce57349', 'js/21-chapter-21.js?v=e0e3f33222'],
      p12: ['js/04-lib-confetti.js?v=4ce57349', 'js/22-chapter-22.js?v=a1775d19'],
      p13: ['js/27-p13-finale.js?v=ea71aa66']
    };
    var SERIAL_THREE_CHAPTERS = { p07: true };
    var POST_COVER_SCRIPTS = ['js/25-rich-interactions.js?v=f270b5c35b'];
    var postCoverBooted = false;
    var chapterPreloaders = {};
    window.__registerChapterPreload = function (id, fn) {
      if (id && typeof fn === 'function') chapterPreloaders[id] = fn;
    };
    var scripts = { /* INTERACTIONS */ };
    var chapterLoadPromises = {};
    var threeScriptQueue = Promise.resolve();
    function loadScriptOnce(src) {
      var file = src.split('?')[0];
      var init = scripts[file];
      if (init) {
        delete scripts[file];
        init.call(window);
      }
      return Promise.resolve();
    }
    window.__loadScriptOnce = loadScriptOnce;

    window.__bootPostCoverScripts = function () {
      if (postCoverBooted) return;
      postCoverBooted = true;
      for (var i = 0; i < POST_COVER_SCRIPTS.length; i++) {
        loadScriptOnce(POST_COVER_SCRIPTS[i]).catch(function () {});
      }
    };

    function loadChapterListSequential(list) {
      var chain = Promise.resolve();
      for (var i = 0; i < list.length; i++) {
        (function (src) {
          chain = chain.then(function () { return loadScriptOnce(src); });
        })(list[i]);
      }
      return chain;
    }

    function loadChapterListParallel(list) {
      return Promise.all(list.map(function (src) { return loadScriptOnce(src); }));
    }

    window.__ensureChapterLoaded = function (id) {
      var list = LAZY_CHAPTER_SCRIPTS[id];
      if (!list || !list.length) return Promise.resolve();
      if (chapterLoadPromises[id]) return chapterLoadPromises[id];
      var isSerial = !!SERIAL_THREE_CHAPTERS[id];
      var run = function () {
        return isSerial ? loadChapterListSequential(list) : loadChapterListParallel(list);
      };
      var p = (isSerial ? threeScriptQueue.then(run) : run()).catch(function (err) {
        delete chapterLoadPromises[id];
        throw err;
      });
      if (isSerial) {
        threeScriptQueue = p.catch(function () {});
      }
      chapterLoadPromises[id] = p;
      return p;
    };

    window.__preloadChapter = function (id, mode) {
      if (matchMedia('(pointer:coarse),(max-width:760px)').matches) return;
      if (window.__preloadChapterVideo) {
        try { window.__preloadChapterVideo(id, mode); } catch (e) {}
      }
      if (chapterPreloaders[id]) {
        try { chapterPreloaders[id](mode); } catch (e) {}
      }
      if (!LAZY_CHAPTER_SCRIPTS[id]) return;
      window.__ensureChapterLoaded(id).then(function () {
        if (chapterPreloaders[id]) {
          try { chapterPreloaders[id](mode); } catch (e) {}
        }
      }).catch(function () {});
    };
  } catch (e) {}
})();
