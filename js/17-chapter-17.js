
(function () {
  try {
    var section = document.getElementById('p07');
    if (!section) return;
    var THREE = (typeof window.THREE_r128 !== 'undefined') ? window.THREE_r128 : undefined;
    var prefersReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var hasThree = (typeof THREE !== 'undefined' && THREE && typeof THREE.WebGLRenderer === 'function' && typeof window.WebGLRenderingContext !== 'undefined');
    var hasGsap = (typeof window.gsap !== 'undefined' && window.gsap && typeof window.gsap.timeline === 'function' && window.gsap.utils && typeof window.gsap.utils.toArray === 'function');

    if (!hasGsap || prefersReduced) { document.body.classList.add('no-anim'); }

    
    var scrollY = 0;
    section.addEventListener('scroll', function () { scrollY = section.scrollTop; }, { passive: true });
    var renderer = null, scene = null, camera = null, hearts = [], rafId = null, threeFailed = false;

    function disposeThree() {
      stopLoop();
      if (window.__disposeThreeResources) {
        window.__disposeThreeResources({ scene: scene, renderer: renderer });
      } else if (renderer) {
        try { renderer.dispose(); } catch (e) {}
        try { renderer.forceContextLoss(); } catch (e) {}
      }
      if (window.__untrackWebGL) window.__untrackWebGL('p07');
      var cv = document.getElementById('bg-canvas');
      if (cv && window.__replaceCanvas) window.__replaceCanvas(cv);
      hearts = [];
      renderer = null;
      scene = null;
      camera = null;
    }

    function initThree() {
      if (renderer || threeFailed || !hasThree) return;
      if (window.__isChapterActive && !window.__isChapterActive('p07')) return;
      try {
        var canvas = document.getElementById('bg-canvas');
        if (!canvas) { threeFailed = true; return; }
        canvas.style.display = '';
        if (window.__trackWebGL) window.__trackWebGL('p07', disposeThree);
        renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'default' });
        var isMobile = window.innerWidth < 768;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
        renderer.setSize(window.innerWidth, window.innerHeight);

        canvas.addEventListener('webglcontextlost', function (e) {
          e.preventDefault();
          if (this.__webglDisposed) return;
          disposeThree();
        }, false);

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
        camera.position.set(0, 2, 10);
        scene.background = null; /* transparent over P07 sakura art */

        var s = new THREE.Shape();
        s.moveTo(0, 0.5);
        s.bezierCurveTo(0, 0.8, -0.6, 0.8, -0.6, 0.3);
        s.bezierCurveTo(-0.6, -0.1, 0, -0.3, 0, -0.6);
        s.bezierCurveTo(0, -0.3, 0.6, -0.1, 0.6, 0.3);
        s.bezierCurveTo(0.6, 0.8, 0, 0.8, 0, 0.5);
        var geometry = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05 });
        var material = new THREE.MeshBasicMaterial({ color: 0xE86A9C, transparent: true, opacity: 0.5, blending: THREE.NormalBlending });
        var heartCount = isMobile ? 12 : 30;
        hearts = [];
        for (var i = 0; i < heartCount; i++) {
          var mesh = new THREE.Mesh(geometry, material);
          mesh.position.set((Math.random() - 0.5) * 15, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 4 - 2);
          mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
          mesh.userData = {
            vy: Math.random() * 0.01 + 0.005,
            rx: Math.random() * 0.02 - 0.01,
            ry: Math.random() * 0.02 - 0.01
          };
          scene.add(mesh);
          hearts.push(mesh);
        }
        if (prefersReduced) renderer.render(scene, camera);
      } catch (err) {
        threeFailed = true;
        disposeThree();
        var cv2 = document.getElementById('bg-canvas');
        if (cv2) cv2.style.display = 'none';
      }
    }
    function resizeThree() {
      if (!renderer || !camera) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (prefersReduced && scene) renderer.render(scene, camera);
    }
    function loop() {
      rafId = null;
      if (!renderer || !scene || !camera || (window.__isChapterActive && !window.__isChapterActive('p07'))) return;
      for (var j = 0; j < hearts.length; j++) {
        var heart = hearts[j];
        heart.position.y += heart.userData.vy;
        heart.rotation.x += heart.userData.rx;
        heart.rotation.y += heart.userData.ry;
        if (heart.position.y > 10) heart.position.y = -10;
      }
      camera.position.y = Math.max(-3, 2 - scrollY * 0.0018);
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    }
    function startLoop() {
      initThree();
      resizeThree();
      if (!renderer) return;
      if (prefersReduced) { renderer.render(scene, camera); return; }
      if (rafId === null) rafId = requestAnimationFrame(loop);
    }
    function stopLoop() {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    }

    
    var p07Tl = null;
    if (hasGsap && !prefersReduced) {
      try {
        var g = window.gsap;
        p07Tl = g.timeline({ paused: true });
        var progEl = section.querySelector('.timeline-progress');
        if (progEl) p07Tl.fromTo(progEl, { scaleY: 0 }, { scaleY: 1, ease: 'power1.out', duration: 0.9 }, 0);
        g.utils.toArray(section.querySelectorAll('.node')).forEach(function (node, i) {
          p07Tl.fromTo(node, { y: 18, scale: 0.97 }, { y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.4)' }, 0.08 + i * 0.1);
        });
      } catch (e) { p07Tl = null; }
    }

    var nodes = section.querySelectorAll('.node');
    nodes.forEach(function (n) {
      var dot = n.querySelector('.node-dot');
      if (dot) dot.classList.add('active');
    });

    function triggerBurst(e, box) {
      if (prefersReduced || !box) return;
      var rect = box.getBoundingClientRect();
      var x = (e && typeof e.clientX === 'number') ? (e.clientX - rect.left) : rect.width / 2;
      var y = (e && typeof e.clientY === 'number') ? (e.clientY - rect.top) : rect.height / 2;
      var colors = ['#d6336c', '#ff8fab', '#e6be5c', '#f288a8'];
      var n = 8 + Math.floor(Math.random() * 4);
      for (var k = 0; k < n; k++) {
        var el = document.createElement('span');
        el.className = 'burst-particle burst-particle--geo';
        el.style.background = colors[k % colors.length];
        el.style.left = x + 'px'; el.style.top = y + 'px';
        el.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px');
        el.style.setProperty('--dy', (-Math.random() * 60 - 10) + 'px');
        box.appendChild(el);
        setTimeout(function (node) { return function () { node.remove(); }; }(el), 650);
      }
    }

    
    var photoCard = document.getElementById('p07-photoCard');
    var photoWrapper = section.querySelector('.photo-card-wrapper');
    var p07MainChildImg = document.getElementById('p07MainChildImg');
    var p07MiniChildBtn = document.getElementById('p07MiniChildBtn');
    var p07MiniChildImg = document.getElementById('p07MiniChildImg');
    var p07ChildZoomBtn = document.getElementById('p07ChildZoomBtn');
    var p07PhotoKeys = ['childhood-2', 'childhood-1', 'recent-sanxiaxiang', 'recent-pigeons', 'recent-night-arch'];

    if (p07MiniChildBtn && p07MainChildImg && p07MiniChildImg) {
      p07MiniChildBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var kMain = p07MainChildImg.getAttribute('data-photo-key') || 'childhood-2';
        var kMini = p07MiniChildImg.getAttribute('data-photo-key') || 'childhood-1';
        p07MainChildImg.setAttribute('data-photo-key', kMini);
        p07MiniChildImg.setAttribute('data-photo-key', kMain);
        if (window.__resolvePhoto) {
          p07MainChildImg.src = window.__resolvePhoto(kMini);
          p07MiniChildImg.src = window.__resolvePhoto(kMain);
        }
        var capEl = document.getElementById('p07ChildCap');
        if (capEl) capEl.textContent = kMini === 'childhood-1' ? '这里是示例文字，可替换成你自' : '这里是示例文字，可替换成你';
        if (photoCard) photoCard.classList.remove('flipped');
        triggerBurst(e, photoWrapper);
      });
    }
    if (p07ChildZoomBtn && p07MainChildImg) {
      p07ChildZoomBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var k = p07MainChildImg.getAttribute('data-photo-key') || 'childhood-2';
        var idx = p07PhotoKeys.indexOf(k);
        if (window.__openPhotoLightbox) window.__openPhotoLightbox(p07PhotoKeys, idx >= 0 ? idx : 0);
      });
    }
    section.querySelectorAll('.p07-node-polaroid').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var k = btn.getAttribute('data-lightbox-key');
        var idx = p07PhotoKeys.indexOf(k);
        if (window.__openPhotoLightbox) window.__openPhotoLightbox(p07PhotoKeys, idx >= 0 ? idx : 0);
      });
    });

    if (photoCard) {
      function flipPhotoCard(e) {
        if (e && e.target && e.target.closest && e.target.closest('.polaroid-zoom-pill')) return;
        photoCard.style.transform = '';
        photoCard.classList.toggle('flipped');
        triggerBurst(e, photoWrapper);
      }
      photoCard.addEventListener('click', flipPhotoCard);
      photoCard.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipPhotoCard(null); }
      });
      photoCard.addEventListener('mousemove', function (e) {
        if (prefersReduced || photoCard.classList.contains('flipped')) return;
        var rect = photoCard.getBoundingClientRect();
        var x = (e.clientX - rect.left) / rect.width - 0.5;
        var y = (e.clientY - rect.top) / rect.height - 0.5;
        photoCard.style.transform = 'rotateY(' + (x * 8) + 'deg) rotateX(' + (-y * 8) + 'deg)';
      });
      photoCard.addEventListener('mouseleave', function () { photoCard.style.transform = ''; });
    }

    
    section.querySelectorAll('.node-dot').forEach(function (dot) {
      dot.addEventListener('click', function (e) {
        e.stopPropagation();
        var node = dot.closest('.node');
        if (!node) return;
        dot.classList.add('active');
        var target = node.querySelector('.card, .photo-card-wrapper');
        if (!prefersReduced && target && typeof target.animate === 'function') {
          target.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }],
            { duration: 300, easing: 'ease-out' }
          );
        }
        node.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'center' });
      });
    });

    
    section.querySelectorAll('.card:not(.photo-card)').forEach(function (card) {
      card.addEventListener('click', function (e) { triggerBurst(e, card); });
    });

    
    var timeline = document.getElementById('timeline');
    if (timeline) {
      timeline.addEventListener('click', function (e) {
        if (e.target.closest('.node')) return;
        var mid = window.innerHeight / 2;
        var best = null, bestDist = Infinity;
        nodes.forEach(function (n) {
          var r = n.getBoundingClientRect();
          var d = Math.abs(r.top + r.height / 2 - mid);
          if (d < bestDist) { bestDist = d; best = n; }
        });
        if (best) best.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'center' });
      });
    }

    
    if (!prefersReduced && window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      var lastTrail = 0;
      section.addEventListener('mousemove', function (e) {
        if (!section.classList.contains('active') || document.hidden) return;
        var now = Date.now();
        if (now - lastTrail < 100) return;
        if (document.querySelectorAll('.trail-heart').length >= 20) return;
        lastTrail = now;
        var s = document.createElement('span');
        s.className = 'trail-heart trail-heart--petal';
        s.style.left = e.clientX + 'px';
        s.style.top = e.clientY + 'px';
        document.body.appendChild(s);
        setTimeout(function () { s.remove(); }, 1000);
      });
    }

    
    var ending = document.getElementById('ending');
    if (ending) {
      ending.addEventListener('click', function () {
        if (prefersReduced) return;
        var big = document.createElement('span');
        big.className = 'p07-end-bloom';
        big.style.cssText = 'position:absolute;left:50%;margin-left:-10px;top:-4px;width:20px;height:20px;border-radius:50%;border:2px solid #d6336c;background:rgba(255,143,171,0.35);--dx:0px;--dy:-38px;animation:p07-burst .8s ease-out forwards;';
        ending.appendChild(big);
        setTimeout(function () { big.remove(); }, 850);
      });
    }

    if (window.__registerChapter) {
      window.__registerChapter('p07', {
        enter: function () {
          scrollY = section.scrollTop;
          startLoop();
          if (p07Tl && !prefersReduced && typeof p07Tl.restart === 'function') {
            try { p07Tl.restart(); } catch (e) {}
          }
        },
        leave: function () {
          if (p07Tl && typeof p07Tl.pause === 'function') {
            try { p07Tl.pause(); } catch (e) {}
          }
          disposeThree();
          document.querySelectorAll('.trail-heart').forEach(function (el) { el.remove(); });
        },
        resize: resizeThree
      });
    }
  } catch (e) {}
})();
