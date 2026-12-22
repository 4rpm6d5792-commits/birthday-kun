
(function () {
  'use strict';
  try {
    var HOLD_MS = 900;
    var PENTA = [523.25, 587.33, 659.25, 783.99, 880.0];

    var main = document.getElementById('p09');
    if (!main) return;
    var ui = document.getElementById('p09-ui');
    var stat = document.getElementById('p09-static');
    var btn = document.getElementById('p09-hold');
    var label = document.getElementById('p09-hold-label');
    var hint = document.getElementById('p09-hint');
    var origLabel = label ? label.textContent : '';
    var origHint = hint ? hint.textContent : '';
    var bar = document.getElementById('p09-progress');
    var letter = document.getElementById('p09-letter');
    var sheen = document.getElementById('p09-sheen');
    var todoBtn = document.getElementById('p09-todo');
    var todoNote = document.getElementById('p09-todo-note');
    var line1El = letter ? letter.querySelector('.p09-line[data-line="1"]') : null;
    var line2El = letter ? letter.querySelector('.p09-line[data-line="2"]') : null;
    var LINE1 = (line1El && line1El.textContent.trim()) || '这里是示例文字，可替换成你自己的';
    var LINE2 = (line2El && line2El.textContent.trim()) || '这里是示例文字，可替换成你自己的';
    var TODO = (todoBtn && todoBtn.textContent.trim()) || '这里是示例文字，可替换成你自己的内容。';
    var bg = document.getElementById('p09-bg');
    var caustic = document.getElementById('p09-caustic');
    var canvas = document.getElementById('p09-canvas');
    var petalBox = document.getElementById('p09-petals');
    var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var staticMode = false;

    function syncLayers() {
      var st = main.scrollTop + 'px';
      if (bg) bg.style.top = st;
      if (caustic) caustic.style.top = st;
      var curCv = document.getElementById('p09-canvas');
      if (curCv) curCv.style.top = st;
      if (petalBox) petalBox.style.top = st;
    }
    main.addEventListener('scroll', syncLayers, { passive: true });

    function showStatic() {
      staticMode = true;
      if (ui) ui.hidden = true;
      var curCv = document.getElementById('p09-canvas');
      if (curCv) curCv.hidden = true;
      if (petalBox) petalBox.hidden = true;
      if (stat) stat.hidden = false;
    }

    var THREE = (typeof window.THREE_0149 !== 'undefined') ? window.THREE_0149 : undefined;
    var hasThree = (typeof THREE !== 'undefined' && THREE && typeof THREE.WebGLRenderer === 'function' && typeof window.WebGLRenderingContext !== 'undefined');
    if (reduceMotion || !hasThree) {
      showStatic();
      if (window.__registerChapter) {
        window.__registerChapter('p09', { enter: syncLayers, leave: function () {}, resize: function () {} });
      }
      return;
    }

    
    if (petalBox) {
      for (var p = 0; p < 14; p++) {
        var el = document.createElement('span');
        el.className = 'p09-petal';
        var left = Math.random() < 0.5 ? Math.random() * 14 : 86 + Math.random() * 10;
        var top = 12 + Math.random() * 72;
        el.style.left = left + '%';
        el.style.top = top + '%';
        el.style.setProperty('--dur', (9 + Math.random() * 7) + 's');
        el.style.setProperty('--delay', (-Math.random() * 8) + 's');
        el.innerHTML = '<i></i>';
        el.addEventListener('pointerdown', function (ev) {
          var t = ev.currentTarget;
          t.style.setProperty('--bx', (20 + Math.random() * 30) + 'px');
          t.style.setProperty('--by', (-20 - Math.random() * 25) + 'px');
          t.classList.add('burst');
          setTimeout(function () { t.classList.remove('burst'); }, 500);
        });
        petalBox.appendChild(el);
      }
    }

    
    function chime(f) {
      try {
        var actx = window.__getAudioContext ? window.__getAudioContext() : null;
        if (!actx) return;
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, actx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.08, actx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.6);
        o.connect(g); g.connect(actx.destination);
        o.start(); o.stop(actx.currentTime + 0.65);
      } catch (e) {}
    }

    var renderer = null, scene = null, camera = null, prism = null, solid = null, edges = null;
    var pGeo = null, points = null, targets = null, starts = null, endColors = null, N = 0;
    var roseC = null, cachedSamples = null;
    var state = 'prism', morphT = 0, handoffT = 0;
    var clock = null, rafId = null, running = false, visible = false, inited = false;
    var spinBoost = 0;

    function sampleText() {
      if (cachedSamples) return cachedSamples;
      var isMobile = window.innerWidth < 768;
      var step = isMobile ? 6 : 5;
      var c = document.createElement('canvas');
      c.width = 1000; c.height = 620;
      var ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      function drawFitted(text, weight, maxPx, y) {
        var size = maxPx;
        ctx.font = weight + ' ' + size + 'px "Noto Serif SC", serif';
        var w = ctx.measureText(text).width;
        if (w > 920) {
          size = Math.max(24, Math.floor(size * (920 / w)));
          ctx.font = weight + ' ' + size + 'px "Noto Serif SC", serif';
        }
        ctx.fillText(text, 500, y);
      }
      drawFitted(LINE1, 600, 62, 230);
      drawFitted(LINE2, 600, 62, 340);
      drawFitted(TODO, 400, 34, 470);
      var data = ctx.getImageData(0, 0, 1000, 620).data;
      var pts = [];
      for (var y = 0; y < 620; y += step) {
        for (var x = 0; x < 1000; x += step) {
          if (data[(y * 1000 + x) * 4 + 3] > 128) pts.push([x, y]);
        }
      }
      
      c.width = 0; c.height = 0;
      cachedSamples = pts;
      return pts;
    }

    function stopLoop() {
      running = false;
      if (clock) clock.stop();
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }

    function disposeWebGL() {
      stopLoop();
      if (window.__disposeThreeResources) {
        window.__disposeThreeResources({ scene: scene, renderer: renderer });
      } else if (renderer) {
        try { renderer.dispose(); } catch (e) {}
        try { renderer.forceContextLoss(); } catch (e) {}
      }
      if (window.__untrackWebGL) window.__untrackWebGL('p09');
      var curCv = document.getElementById('p09-canvas');
      if (curCv && window.__replaceCanvas) {
        canvas = window.__replaceCanvas(curCv);
      }
      renderer = null; scene = null; camera = null;
      prism = null; solid = null; edges = null;
      pGeo = null; points = null; clock = null;
      inited = false;
    }

    function revealLetterDirect() {
      state = 'letter';
      var curCv = document.getElementById('p09-canvas');
      if (curCv) curCv.style.visibility = 'hidden';
      if (letter) {
        letter.hidden = false;
        letter.style.opacity = '1';
        letter.classList.add('show');
      }
      if (label) label.textContent = '场景示例';
      if (hint) hint.textContent = '这里是示例文字，可替换成你自';
      
      disposeWebGL();
    }

    function resize() {
      if (!renderer || !camera || !points) return;
      var w = main.clientWidth || window.innerWidth, h = main.clientHeight || window.innerHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      var visW = 2 * 11 * Math.tan(22.5 * Math.PI / 180) * camera.aspect;
      var fit = Math.min(1, (visW * 0.92) / 9.5);
      points.scale.setScalar(fit);
      camera.updateProjectionMatrix();
    }

    function initWebGL() {
      if (inited || staticMode || !hasThree) return;
      if (window.__isChapterActive && !window.__isChapterActive('p09')) return;
      canvas = document.getElementById('p09-canvas');
      if (!canvas) { showStatic(); return; }
      inited = true;
      try {
        if (window.__trackWebGL) window.__trackWebGL('p09', disposeWebGL);
        var isMobile = window.innerWidth < 768;
        renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'default' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
        canvas.addEventListener('webglcontextlost', function (e) {
          e.preventDefault();
          if (this.__webglDisposed) return;
          disposeWebGL();
          if (state !== 'letter') showStatic();
        }, false);

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
        camera.position.set(0, 0, 11);
        scene.add(new THREE.AmbientLight(0xfff5f7, 0.7));
        var key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(4, 6, 8); scene.add(key);
        var rose = new THREE.PointLight(0xe88aa7, 1.2, 30); rose.position.set(-4, 3, 4); scene.add(rose);

        prism = new THREE.Group();
        // Six main facets, alternating shoulder heights and pointed ends.
        var facets = [], rim = function(i,upper){
          var t=i*Math.PI/3 + (upper?.13:0),r=upper?.73:.79;
          return [Math.cos(t)*r,(upper?.54:-.49)+.066*Math.cos(3*t),Math.sin(t)*r];
        };
        for(var face=0;face<6;face++){
          var topA=rim(face,true),topB=rim(face+1,true),bottomA=rim(face,false),bottomB=rim(face+1,false);
          facets.push(...topB,...topA,.055,1.53,0,...bottomA,...bottomB,-.05,-1.45,0,
                      ...bottomA,...topA,...topB,...bottomA,...topB,...bottomB);
        }
        var icoGeo=new THREE.BufferGeometry();
        icoGeo.setAttribute('position',new THREE.Float32BufferAttribute(facets,3));
        icoGeo.computeVertexNormals();
        var vault=new THREE.TextureLoader().load('media/dome.webp');
        vault.mapping=THREE.EquirectangularReflectionMapping;
        vault.encoding=THREE.sRGBEncoding;
        scene.environment=vault;
        prism.rotation.z=-.14;
        solid = new THREE.Mesh(
          icoGeo,
          new THREE.MeshPhysicalMaterial({
            color: 0xef76a2, metalness: .36, roughness: .094, envMapIntensity: 1.38, flatShading: true,
            clearcoat: .7, transparent: true, opacity: .92, emissive: 0x35071c
          })
        );
        edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(icoGeo),
          new THREE.LineBasicMaterial({ color: 0xffebdd, transparent: true, opacity: .42 })
        );
        prism.add(solid); prism.add(edges);
        prism.position.y = 0.4;
        scene.add(prism);

        var samples = sampleText();
        N = samples.length;
        targets = new Float32Array(N * 3);
        starts = new Float32Array(N * 3);
        var colors = new Float32Array(N * 3);
        endColors = new Float32Array(N * 3);
        roseC = new THREE.Color(0xd84b79);
        var inkC = new THREE.Color(0x3b1e2b);
        var plumC = new THREE.Color(0x6b2142), goldC = new THREE.Color(0xc86d51);
        for (var i = 0; i < N; i++) {
          var sx = samples[i][0], sy = samples[i][1];
          targets[i * 3] = (sx - 500) * 0.0095;
          targets[i * 3 + 1] = (310 - sy) * 0.0095;
          targets[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
          var a = Math.random() * Math.PI * 2, r = 2.2 + Math.random() * 1.6;
          starts[i * 3] = Math.cos(a) * r;
          starts[i * 3 + 1] = 0.4 + Math.sin(a) * r * 0.6;
          starts[i * 3 + 2] = (Math.random() - 0.5) * 2;
          var specular = Math.random() < 0.15;
          var end = specular ? (Math.random() < 0.5 ? roseC : goldC) : (sy > 420 ? plumC : inkC);
          endColors[i * 3] = end.r; endColors[i * 3 + 1] = end.g; endColors[i * 3 + 2] = end.b;
          colors[i * 3] = roseC.r; colors[i * 3 + 1] = roseC.g; colors[i * 3 + 2] = roseC.b;
        }
        pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.BufferAttribute(starts.slice(), 3));
        pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        points = new THREE.Points(pGeo, new THREE.PointsMaterial({
          size: 0.065, vertexColors: true, transparent: true, opacity: 0,
          blending: THREE.NormalBlending, depthWrite: false, sizeAttenuation: true
        }));
        points.position.y = 0.1;
        scene.add(points);
        clock = new THREE.Clock();
        resize();
      } catch (e) {
        disposeWebGL();
        showStatic();
      }
    }

    function easeInOutQuart(t) { return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2; }

    function tick() {
      rafId = null;
      if (!running || !renderer || !visible || !clock) return;
      if (window.__isChapterActive && !window.__isChapterActive('p09')) {
        stopLoop();
        return;
      }
      rafId = requestAnimationFrame(tick);
      var dt = Math.min(clock.getDelta(), 0.05);
      if (state === 'prism' || state === 'shattering') {
        prism.rotation.y += dt * (0.25 + spinBoost);
        prism.rotation.x += dt * 0.08;
        spinBoost = Math.max(0, spinBoost - dt * 1.2);
      }
      if (state === 'shattering') {
        var s = Math.max(0.001, prism.scale.x - dt * 2.2);
        prism.scale.setScalar(s);
        solid.material.opacity = Math.max(0, solid.material.opacity - dt * 2);
        edges.material.opacity = Math.max(0, edges.material.opacity - dt * 2);
        if (s <= 0.01) { state = 'morphing'; }
      }
      if (state === 'morphing') {
        morphT = Math.min(1, morphT + dt / 1.8);
        var e = easeInOutQuart(morphT);
        var pos = pGeo.attributes.position.array;
        var col = pGeo.attributes.color.array;
        for (var i = 0; i < N; i++) {
          pos[i * 3] = starts[i * 3] + (targets[i * 3] - starts[i * 3]) * e;
          pos[i * 3 + 1] = starts[i * 3 + 1] + (targets[i * 3 + 1] - starts[i * 3 + 1]) * e;
          pos[i * 3 + 2] = starts[i * 3 + 2] + (targets[i * 3 + 2] - starts[i * 3 + 2]) * e;
          col[i * 3] = roseC.r + (endColors[i * 3] - roseC.r) * e;
          col[i * 3 + 1] = roseC.g + (endColors[i * 3 + 1] - roseC.g) * e;
          col[i * 3 + 2] = roseC.b + (endColors[i * 3 + 2] - roseC.b) * e;
        }
        points.material.opacity = Math.min(1, morphT * 1.4);
        pGeo.attributes.position.needsUpdate = true;
        pGeo.attributes.color.needsUpdate = true;
        if (morphT >= 1) { state = 'handoff'; handoffT = 0; letter.hidden = false; }
      }
      if (state === 'handoff') {
        handoffT = Math.min(1, handoffT + dt / 0.35);
        points.material.opacity = 1 - handoffT;
        letter.style.opacity = String(handoffT);
        if (handoffT >= 1) {
          revealLetterDirect();
          return;
        }
      }
      if (renderer && scene && camera) renderer.render(scene, camera);
    }
    function startLoop() {
      if (staticMode || state === 'letter') return;
      initWebGL();
      if (!renderer || running || !visible || state === 'letter') return;
      running = true;
      clock.start();
      tick();
    }

    
    var dragging = false, lastX = 0;
    main.addEventListener('pointerdown', function (ev) {
      if (!ev.target || ev.target.id !== 'p09-canvas') return;
      if (state !== 'prism' || !prism) return;
      if(!holdRaf){holdStart=performance.now();holdRaf=requestAnimationFrame(holdProgress)} dragging = true; lastX = ev.clientX;
      spinBoost = 2.5;
      if (caustic) {
        caustic.style.opacity = '0.45';
        setTimeout(function () { caustic.style.opacity = '0'; }, 500);
      }
      chime(PENTA[Math.min(4, Math.floor(ev.clientX / window.innerWidth * 5))]);
    });
    window.addEventListener('pointermove', function (ev) {
      if (dragging && state === 'prism' && prism) {
        if(Math.abs(ev.clientX-lastX)>1)cancelHold(); prism.rotation.y += (ev.clientX - lastX) * 0.012;
        lastX = ev.clientX;
      }
    });
    function endDrag(){ if(dragging)cancelHold(); dragging = false; }
    window.addEventListener('pointerup',endDrag);
    window.addEventListener('pointercancel',endDrag);
    window.addEventListener('blur',endDrag);

    
    var tiltX = 0, tiltY = 0;
    function applyTilt() {
      if (!letter || !sheen) return;
      letter.style.transform = 'perspective(900px) rotateX(' + tiltX + 'deg) rotateY(' + tiltY + 'deg)';
      sheen.style.transform = 'translateX(' + (tiltY * 8) + 'px)';
    }
    main.addEventListener('pointermove', function (ev) {
      if (state !== 'letter' || ev.pointerType !== 'mouse') return;
      tiltY = (ev.clientX / window.innerWidth - 0.5) * 12;
      tiltX = (0.5 - ev.clientY / window.innerHeight) * 12;
      applyTilt();
    });
    if (letter) {
      letter.addEventListener('pointermove', function (ev) {
        if (state !== 'letter' || ev.pointerType === 'mouse') return;
        tiltY = (ev.clientX / window.innerWidth - 0.5) * 12;
        tiltX = (0.5 - ev.clientY / window.innerHeight) * 12;
        applyTilt();
      });
    }

    Array.prototype.forEach.call(main.querySelectorAll('.p09-line'), function (line) {
      line.addEventListener('click', function () { line.classList.toggle('lit'); });
    });

    if (todoBtn) {
      todoBtn.addEventListener('click', function () {
        todoBtn.classList.add('pop');
        setTimeout(function () { todoBtn.classList.remove('pop'); }, 450);
        if (todoNote) todoNote.hidden = false;
        var rect = todoBtn.getBoundingClientRect();
        var card = letter.getBoundingClientRect();
        for (var m = 0; m < 10; m++) {
          var mote = document.createElement('span');
          mote.className = 'p09-mote';
          mote.style.left = (rect.left - card.left + Math.random() * rect.width) + 'px';
          mote.style.top = (rect.top - card.top) + 'px';
          letter.appendChild(mote);
          setTimeout(function (el) { return function () { el.remove(); }; }(mote), 950);
        }
      });
    }

    main.classList.add('ready');

    
    var holdStart = 0, holdRaf = 0;
    function holdProgress(now) {
      var p = Math.min(1, (now - holdStart) / HOLD_MS);
      document.getElementById("p09-canvas").style.filter="brightness("+(1+p*.65)+") drop-shadow(0 0 "+p*35+"px pink)"; if (bar) bar.style.transform = 'scaleX(' + p + ')';
      if (p >= 1) { finishHold(); return; }
      holdRaf = requestAnimationFrame(holdProgress);
    }
    function finishHold() {
      cancelAnimationFrame(holdRaf);
      holdRaf = 0;document.getElementById("p09-canvas").style.filter="";
      if (bar) bar.style.transform = 'scaleX(0)';
      if (state !== 'prism') return;
      chime(659.25);
      if (navigator.vibrate) { try { navigator.vibrate([15, 30, 20]); } catch (e) {} }
      initWebGL();
      if (!renderer || staticMode) {
        revealLetterDirect();
        return;
      }
      state = 'shattering';
      visible = true;
      if (label) label.textContent = '星光正在聚拢…';
      if (hint) hint.textContent = '';
      startLoop();
    }
    function replay() {
      disposeWebGL();
      state = 'shattering';
      morphT = 0; handoffT = 0;
      var curCv = document.getElementById('p09-canvas');
      if (curCv) curCv.style.visibility = 'visible';
      if (letter) {
        letter.classList.remove('show');
        letter.style.opacity = '0';
        letter.hidden = true;
      }
      Array.prototype.forEach.call(main.querySelectorAll('.p09-line'), function (l) { l.classList.remove('lit'); });
      if (todoNote) todoNote.hidden = true;
      initWebGL();
      if (!renderer || staticMode) {
        revealLetterDirect();
        return;
      }
      prism.scale.setScalar(1);
      solid.material.opacity = 0.9; edges.material.opacity = .42;
      points.material.opacity = 0;
      chime(659.25);
      if (navigator.vibrate) { try { navigator.vibrate([15, 30, 20]); } catch (e) {} }
      if (label) label.textContent = '星光正在聚拢…';
      if (hint) hint.textContent = '';
      visible = true;
      startLoop();
    }
    window.addEventListener('pointercancel',()=>{dragging=false;cancelHold()});
    function cancelHold() {
      const cv=document.getElementById("p09-canvas");if(cv)cv.style.filter="";
      if (holdRaf) { cancelAnimationFrame(holdRaf); holdRaf = 0; }
      if (bar) bar.style.transform = 'scaleX(0)';
    }
    if (btn) {
      btn.addEventListener('contextmenu', function (ev) {
        ev.preventDefault();
      });
      btn.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        if (state === 'letter') { replay(); return; }
        if (state !== 'prism') return;
        holdStart = performance.now();
        holdRaf = requestAnimationFrame(holdProgress);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) {
        btn.addEventListener(n, cancelHold);
      });
      btn.addEventListener('keydown', function (ev) {
        if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) {
          if (ev.key === ' ') ev.preventDefault();
          if (state === 'letter') { replay(); return; }
          if (state !== 'prism') return;
          holdStart = performance.now();
          holdRaf = requestAnimationFrame(holdProgress);
        }
      });
      btn.addEventListener('keyup', function (ev) {
        if (ev.key === ' ' || ev.key === 'Enter') cancelHold();
      });
    }

    if (window.__registerChapter) {
      window.__registerChapter('p09', {
        enter: function () {
          visible = true;
          syncLayers();
          if (!staticMode && state !== 'letter') {
            var curCv = document.getElementById('p09-canvas');
            if (curCv) curCv.style.visibility = 'visible';
            initWebGL();
            resize();
            startLoop();
          }
        },
        leave: function () {
          visible = false;
          dragging = false;
          cancelHold();
          if (state !== 'letter' && state !== 'prism') {
            state = 'prism';
            morphT = 0; handoffT = 0;
            if (letter) {
              letter.classList.remove('show');
              letter.style.opacity = '0';
              letter.hidden = true;
            }
            if (label && origLabel) label.textContent = origLabel;
            if (hint && origHint) hint.textContent = origHint;
          }
          disposeWebGL();
        },
        resize: resize
      });
    }
  } catch (e) {
    try {
      var u = document.getElementById('p09-ui');
      var st = document.getElementById('p09-static');
      if (u) u.hidden = true;
      if (st) st.hidden = false;
    } catch (e2) {}
  }
})();
