
  
  (function () {
    try {
      const section = document.getElementById('p01');
      const stage = document.getElementById('p01-stage');
      const fallbackTwenty = document.getElementById('p01-fallback-twenty');
      const btnTint = document.getElementById('p01-btn-tint');
      const btnSpin = document.getElementById('p01-btn-spin');
      const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      const finePointer = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);

      const TINTS = [0xffd6d6, 0xf97ba3, 0xff9ebb];
      const CSS_TINTS = [
        'linear-gradient(125deg,#fff5f8 0%,#ff8cb6 22%,#f5c86c 44%,#ff5c8a 68%,#ffd1e1 86%,#fff5f8 100%)',
        'linear-gradient(125deg,#fff5f8 0%,#ff9ebb 25%,#f97ba3 52%,#ffd877 76%,#fff5f8 100%)',
        'linear-gradient(125deg,#fff7fa 0%,#ffd6d6 22%,#f97ba3 50%,#e88ca0 76%,#f5c86c 100%)'
      ];
      let tintIdx = 0;

      let THREE = null, RoomEnvironment = null, FontLoader = null, TextGeometry = null;
      let modsLoading = false, modsFailed = false, cachedFont = null;

      let glassMat = null, group = null, knotFallback = null, heroAdded = false;
      let targetTint = null, envRT = null;
      let sweepLight = null, goldDust = null, auraRing = null;
      let bounceT = 1, velX = 0, velY = 0, px = 0, py = 0, targetRX = 0, targetRY = 0;
      let dragging = false, lastX = 0, lastY = 0, lastInteract = 0, idleDir = 1, animTime = 0;
      let renderer = null, scene = null, camera = null, dust = null, rafId = null;
      let fontTimer = 0, fallbackRevealTimer = 0, defer3dTimer = 0, buildGen = 0;
      let raycaster = null, pointerNDC = null;
      const THREE160_SRC = 'js/10-lib-three-0.160-bundle.js?v=1b399b11';

      function applyFallbackTilt(nx, ny) {
        if (!fallbackTwenty || reduced) return;
        fallbackTwenty.style.setProperty('--ry', (nx * 18).toFixed(1) + 'deg');
        fallbackTwenty.style.setProperty('--rx', (-ny * 12).toFixed(1) + 'deg');
      }

      function notifyHeroSettled() {
        window.__p01HeroReady = true;
        try { window.dispatchEvent(new Event('p01-3d-ready')); } catch (e) {}
      }
      function fail() {
        if (fallbackRevealTimer) { clearTimeout(fallbackRevealTimer); fallbackRevealTimer = 0; }
        if (section) {
          section.classList.add('no-webgl');
          section.classList.add('p01-fallback-show');
          section.classList.remove('p01-3d-ready');
        }
        notifyHeroSettled();
      }
      function markHeroReady() {
        if (fallbackRevealTimer) { clearTimeout(fallbackRevealTimer); fallbackRevealTimer = 0; }
        if (renderer && scene && camera) {
          try { renderer.render(scene, camera); } catch (e) {}
        }
        if (section) {
          section.classList.remove('no-webgl');
          section.classList.remove('p01-fallback-show');
          section.classList.add('p01-3d-ready');
        }
        notifyHeroSettled();
      }
      function applyTint() {
        tintIdx = (tintIdx + 1) % TINTS.length;
        if (targetTint) targetTint.set(TINTS[tintIdx]);
        if (fallbackTwenty) {
          fallbackTwenty.style.backgroundImage = CSS_TINTS[tintIdx];
          fallbackTwenty.style.backgroundSize = '240% 240%';
          fallbackTwenty.style.webkitBackgroundClip = 'text';
          fallbackTwenty.style.backgroundClip = 'text';
        }
        if (reduced && renderer && scene && camera && glassMat && targetTint) {
          glassMat.color.copy(targetTint);
          try { renderer.render(scene, camera); } catch (e) {}
        }
      }
      if (btnTint) btnTint.addEventListener('click', applyTint);

      function stopLoop() {
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      }

      function disposeScene() {
        buildGen++;
        stopLoop();
        if (defer3dTimer) { clearTimeout(defer3dTimer); defer3dTimer = 0; }
        if (fontTimer) { clearTimeout(fontTimer); fontTimer = 0; }
        if (fallbackRevealTimer) { clearTimeout(fallbackRevealTimer); fallbackRevealTimer = 0; }
        dragging = false;
        const dom = renderer ? renderer.domElement : null;
        if (window.__disposeThreeResources) {
          window.__disposeThreeResources({
            scene: scene,
            renderer: renderer,
            extras: envRT ? [envRT] : []
          });
        } else {
          try { if (envRT && envRT.dispose) envRT.dispose(); } catch (e) {}
          try { if (renderer && renderer.dispose) renderer.dispose(); } catch (e) {}
          try { if (renderer && renderer.forceContextLoss) renderer.forceContextLoss(); } catch (e) {}
        }
        if (dom && dom.parentNode) dom.parentNode.removeChild(dom);
        if (window.__untrackWebGL) window.__untrackWebGL('p01');
        renderer = null; scene = null; camera = null; group = null;
        glassMat = null; dust = null; goldDust = null; auraRing = null; sweepLight = null;
        knotFallback = null; envRT = null;
        heroAdded = false;
        if (section) section.classList.remove('p01-3d-ready');
        
        document.querySelectorAll('.p01-petal').forEach(function (el) { el.remove(); });
      }

      function resize() {
        if (!stage || !renderer || !camera) return;
        const w = stage.clientWidth, h = stage.clientHeight;
        if (!w || !h) return;
        camera.aspect = w / h;
        camera.position.z = camera.aspect < 0.85 ? 6.6 : 5.35;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }

      function render() {
        if (renderer && scene && camera) renderer.render(scene, camera);
      }

      function tick() {
        rafId = null;
        if (!renderer || !scene || !camera || !group || !glassMat) return;
        if (!window.__isChapterActive || !window.__isChapterActive('p01')) return;
        animTime += 0.016;
        group.rotation.y += velY;
        group.rotation.x += velX;
        velX *= 0.94; velY *= 0.94;
        if (group.rotation.y > 0.95) { group.rotation.y = 0.95; velY *= -0.3; }
        if (group.rotation.y < -0.95) { group.rotation.y = -0.95; velY *= -0.3; }
        if (group.rotation.x > 0.42) { group.rotation.x = 0.42; velX *= -0.3; }
        if (group.rotation.x < -0.42) { group.rotation.x = -0.42; velX *= -0.3; }
        if (!reduced && !dragging && Date.now() - lastInteract > 2200) {
          group.rotation.y += idleDir * 0.0042;
          if (group.rotation.y > 0.56) idleDir = -1;
          if (group.rotation.y < -0.56) idleDir = 1;
          group.rotation.x += ((Math.sin(animTime * 0.85) * 0.1) - group.rotation.x) * 0.025;
        }
        targetRX += ((py * 0.24) - targetRX) * 0.06;
        targetRY += ((px * 0.34) - targetRY) * 0.06;
        group.position.x = targetRY * 0.34;
        group.position.y = -targetRX * 0.28 + Math.sin(animTime * 1.4) * 0.06;
        if (bounceT < 1) {
          bounceT = Math.min(1, bounceT + 0.03);
          const s = 1 + 0.2 * Math.sin(bounceT * Math.PI);
          group.scale.setScalar(s);
        } else if (group.scale.x !== 1) group.scale.setScalar(1);
        if (targetTint) glassMat.color.lerp(targetTint, 0.12);
        
        glassMat.emissiveIntensity = 0.15 + 0.11 * (0.5 + 0.5 * Math.sin(animTime * 1.8));
        if (sweepLight) {
          sweepLight.position.x = Math.cos(animTime * 1.15) * 3.4;
          sweepLight.position.y = Math.sin(animTime * 0.85) * 1.6 + 0.6;
          sweepLight.position.z = 2.6 + Math.sin(animTime * 1.15) * 0.8;
        }
        if (dust) dust.rotation.y += 0.0011;
        if (goldDust) {
          goldDust.rotation.y -= 0.0022;
          goldDust.rotation.z = Math.sin(animTime * 0.5) * 0.18;
        }
        if (auraRing) {
          auraRing.rotation.z += 0.003;
          auraRing.rotation.x = 1.15 + Math.sin(animTime * 0.7) * 0.08;
        }
        render();
        rafId = requestAnimationFrame(tick);
      }

      function startLoop() {
        if (!renderer || !scene || !camera) return;
        resize();
        if (reduced) { render(); return; }
        lastInteract = Date.now() - 2500;
        if (rafId === null) rafId = requestAnimationFrame(tick);
      }

      function initScene() {
        if (renderer) { startLoop(); return; }
        if (modsFailed || !section || !stage) { fail(); return; }
        if (typeof THREE === 'undefined' || !THREE || typeof THREE.WebGLRenderer !== 'function') { fail(); return; }
        if (typeof window.WebGLRenderingContext === 'undefined') { fail(); return; }
        if (window.__isChapterActive && !window.__isChapterActive('p01')) return;

        const myGen = ++buildGen;
        try {
          if (window.__trackWebGL) window.__trackWebGL('p01', disposeScene);
          scene = new THREE.Scene();
          scene.background = null;

          camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
          camera.position.set(0, 0, 5.35);

          const isMobile = window.innerWidth < 768;
          renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.14;
          stage.appendChild(renderer.domElement);

          renderer.domElement.addEventListener('webglcontextlost', function (e) {
            e.preventDefault();
            if (this.__webglDisposed) return;
            disposeScene();
            fail();
          }, false);

          if (RoomEnvironment && typeof THREE.PMREMGenerator === 'function') {
            const pmrem = new THREE.PMREMGenerator(renderer);
            const room = new RoomEnvironment();
            envRT = pmrem.fromScene(room, 0.04);
            scene.environment = envRT.texture;
            if (typeof room.dispose === 'function') room.dispose();
            pmrem.dispose();
          }

          if (!targetTint) targetTint = new THREE.Color(TINTS[tintIdx]);
          else targetTint.set(TINTS[tintIdx]);

          group = new THREE.Group();
          scene.add(group);

          glassMat = new THREE.MeshPhysicalMaterial({
            color: TINTS[tintIdx], metalness: 0.04, roughness: 0.07,
            transmission: 0.94, thickness: 1.9, ior: 1.52,
            iridescence: 1.0, iridescenceIOR: 1.38, iridescenceThicknessRange: [160, 540],
            clearcoat: 1.0, clearcoatRoughness: 0.05,
            emissive: new THREE.Color(0xff6b9d), emissiveIntensity: 0.18,
            attenuationColor: new THREE.Color(0xffb8cf), attenuationDistance: 2.0,
            specularIntensity: 1.0, envMapIntensity: 1.35
          });
          const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6be5c, metalness: 0.88, roughness: 0.22 });
          const terraMat = new THREE.MeshStandardMaterial({ color: 0xf48fb1, metalness: 0.15, roughness: 0.45 });

          
          auraRing = new THREE.Mesh(
            new THREE.TorusGeometry(1.92, 0.016, 12, 80),
            new THREE.MeshStandardMaterial({
              color: 0xffe4a3, metalness: 0.82, roughness: 0.24,
              transparent: true, opacity: 0.62
            })
          );
          auraRing.rotation.set(1.15, 0.25, 0);
          group.add(auraRing);

          function buildLantern() {
            const g = new THREE.Group();
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.55, 24, 1, true), glassMat);
            g.add(body);
            const ringGeo = new THREE.TorusGeometry(0.42, 0.035, 12, 32);
            const ringTop = new THREE.Mesh(ringGeo, goldMat);
            ringTop.rotation.x = Math.PI / 2; ringTop.position.y = 0.28; g.add(ringTop);
            const ringBottom = ringTop.clone(); ringBottom.position.y = -0.28; g.add(ringBottom);
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 0.1, 24), goldMat);
            cap.position.y = 0.33; g.add(cap);
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), terraMat);
            stem.position.y = -0.42; g.add(stem);
            const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 12), terraMat);
            tassel.rotation.x = Math.PI; tassel.position.y = -0.62; g.add(tassel);
            return g;
          }
          const lantern = buildLantern();
          lantern.position.set(1.75, -0.92, 0.15);
          lantern.scale.setScalar(0.46);
          group.add(lantern);

          heroAdded = false;
          function addTextHero(font) {
            if (myGen !== buildGen || heroAdded || !group || !glassMat || !TextGeometry) return;
            heroAdded = true;
            const geo = new TextGeometry('20', {
              font: font, size: 2.02, height: 0.56, curveSegments: 10,
              bevelEnabled: true, bevelThickness: 0.075, bevelSize: 0.05, bevelSegments: 4
            });
            geo.center();
            const mesh = new THREE.Mesh(geo, glassMat);
            mesh.name = 'twenty';
            group.add(mesh);
            markHeroReady();
          }
          function buildKnotFallback() {
            if (myGen !== buildGen || heroAdded) return;
            heroAdded = true;
            /* Keep the sculpted CSS crystal glowing "20" visible over 3D stardust when 3D font CDN is unavailable */
            if (section) {
              section.classList.add('no-webgl');
              section.classList.remove('p01-3d-ready');
            }
          }

          if (cachedFont) {
            addTextHero(cachedFont);
          } else if (FontLoader && TextGeometry) {
            fontTimer = setTimeout(buildKnotFallback, 3500);
            try {
              const font = new FontLoader().parse({"cssFontWeight":"bold","ascender":1216,"underlinePosition":-100,"cssFontStyle":"normal","boundingBox":{"yMin":-333,"xMin":-162,"yMax":1216,"xMax":1681},"resolution":1000,"original_font_information":{"postscript_name":"Helvetiker-Bold","version_string":"Version 1.00 2004 initial release","vendor_url":"http://www.magenta.gr","full_font_name":"Helvetiker Bold","font_family_name":"Helvetiker","copyright":"Copyright (c) Magenta ltd, 2004.","description":"","trademark":"","designer":"","designer_url":"","unique_font_identifier":"Magenta ltd:Helvetiker Bold:22-10-104","license_url":"http://www.ellak.gr/fonts/MgOpen/license.html","license_description":"Copyright (c) 2004 by MAGENTA Ltd. All Rights Reserved.\r\n\r\nPermission is hereby granted, free of charge, to any person obtaining a copy of the fonts accompanying this license (\"Fonts\") and associated documentation files (the \"Font Software\"), to reproduce and distribute the Font Software, including without limitation the rights to use, copy, merge, publish, distribute, and/or sell copies of the Font Software, and to permit persons to whom the Font Software is furnished to do so, subject to the following conditions: \r\n\r\nThe above copyright and this permission notice shall be included in all copies of one or more of the Font Software typefaces.\r\n\r\nThe Font Software may be modified, altered, or added to, and in particular the designs of glyphs or characters in the Fonts may be modified and additional glyphs or characters may be added to the Fonts, only if the fonts are renamed to names not containing the word \"MgOpen\", or if the modifications are accepted for inclusion in the Font Software itself by the each appointed Administrator.\r\n\r\nThis License becomes null and void to the extent applicable to Fonts or Font Software that has been modified and is distributed under the \"MgOpen\" name.\r\n\r\nThe Font Software may be sold as part of a larger software package but no copy of one or more of the Font Software typefaces may be sold by itself. \r\n\r\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL MAGENTA OR PERSONS OR BODIES IN CHARGE OF ADMINISTRATION AND MAINTENANCE OF THE FONT SOFTWARE BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE FONT SOFTWARE.","manufacturer_name":"Magenta ltd","font_sub_family_name":"Bold"},"descender":-334,"familyName":"Helvetiker","lineHeight":1549,"underlineThickness":50,"glyphs":{"2":{"x_min":64,"x_max":764,"ha":828,"o":"m 764 685 q 675 452 764 541 q 484 325 637 415 q 307 168 357 250 l 754 168 l 754 0 l 64 0 q 193 301 64 175 q 433 480 202 311 q 564 673 564 576 q 519 780 564 737 q 416 824 475 824 q 318 780 358 824 q 262 633 270 730 l 80 633 q 184 903 80 807 q 415 988 276 988 q 654 907 552 988 q 764 685 764 819 "},"0":{"x_min":51,"x_max":779,"ha":828,"o":"m 415 -26 q 142 129 242 -26 q 51 476 51 271 q 141 825 51 683 q 415 984 242 984 q 687 825 585 984 q 779 476 779 682 q 688 131 779 271 q 415 -26 587 -26 m 415 137 q 529 242 485 137 q 568 477 568 338 q 530 713 568 619 q 415 821 488 821 q 303 718 344 821 q 262 477 262 616 q 301 237 262 337 q 415 137 341 137 "}}});
              if (fontTimer) { clearTimeout(fontTimer); fontTimer = 0; }
              cachedFont = font;
              addTextHero(font);
            } catch (e) {
              if (fontTimer) { clearTimeout(fontTimer); fontTimer = 0; }
              buildKnotFallback();
            }
          } else {
            buildKnotFallback();
          }

          const N = isMobile ? 130 : 210;
          const pos = new Float32Array(N * 3);
          for (let i = 0; i < N; i++) {
            const r = 1.65 + Math.random() * 2.4;
            const t = Math.random() * Math.PI * 2;
            const p = Math.acos(2 * Math.random() - 1);
            pos[i * 3] = r * Math.sin(p) * Math.cos(t);
            pos[i * 3 + 1] = r * Math.cos(p) * 0.72;
            pos[i * 3 + 2] = r * Math.sin(p) * Math.sin(t) - 0.5;
          }
          const dustGeo = new THREE.BufferGeometry();
          dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
            color: 0xf97ba3, size: 0.048, transparent: true, opacity: 0.78, sizeAttenuation: true, depthWrite: false
          }));
          scene.add(dust);

          
          const GN = isMobile ? 64 : 110;
          const gpos = new Float32Array(GN * 3);
          for (let i = 0; i < GN; i++) {
            const ang = (i / GN) * Math.PI * 2 + Math.random() * 0.25;
            const rad = 1.75 + (Math.random() - 0.5) * 0.65;
            gpos[i * 3] = Math.cos(ang) * rad;
            gpos[i * 3 + 1] = (Math.random() - 0.5) * 0.55 + Math.sin(ang * 2) * 0.24;
            gpos[i * 3 + 2] = Math.sin(ang) * rad * 0.65;
          }
          const gGeo = new THREE.BufferGeometry();
          gGeo.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
          goldDust = new THREE.Points(gGeo, new THREE.PointsMaterial({
            color: 0xffe08a, size: 0.056, transparent: true, opacity: 0.88, sizeAttenuation: true, depthWrite: false
          }));
          scene.add(goldDust);

          scene.add(new THREE.AmbientLight(0xfff5f8, 0.72));
          const key = new THREE.DirectionalLight(0xff8fb6, 2.3);
          key.position.set(3, 5, 4);
          scene.add(key);
          const fill = new THREE.DirectionalLight(0xffe1b5, 1.5);
          fill.position.set(-3.5, -2, 3.2);
          scene.add(fill);
          const rim = new THREE.DirectionalLight(0xffffff, 1.4);
          rim.position.set(0, 3.5, -4);
          scene.add(rim);
          sweepLight = new THREE.PointLight(0xfff0c2, 3.2, 12);
          sweepLight.position.set(2.8, 1.0, 2.8);
          scene.add(sweepLight);

          if (!raycaster) raycaster = new THREE.Raycaster();
          if (!pointerNDC) pointerNDC = new THREE.Vector2();

          startLoop();
        } catch (err) {
          disposeScene();
          fail();
        }
      }

      function loadThreeBundleAsync() {
        if (window.__THREE160) return Promise.resolve();
        if (typeof window.__loadScriptOnce === 'function') {
          return window.__loadScriptOnce(THREE160_SRC);
        }
        return new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = THREE160_SRC;
          s.async = true;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Failed to load Three.js'));
          (document.body || document.head || document.documentElement).appendChild(s);
        });
      }

      async function ensureModulesAndEnter() {
        /* Immediately reveal sculpted CSS "20" & resolve unlock veil without blocking on WebGL/Three.js */
        if (section && !section.classList.contains('p01-3d-ready')) {
          section.classList.add('p01-fallback-show');
        }
        notifyHeroSettled();

        if (modsFailed) { fail(); return; }
        if (THREE) {
          if (defer3dTimer) { clearTimeout(defer3dTimer); defer3dTimer = 0; }
          defer3dTimer = setTimeout(() => {
            defer3dTimer = 0;
            if (!window.__isChapterActive || window.__isChapterActive('p01')) initScene();
          }, 80);
          return;
        }
        if (modsLoading) return;
        modsLoading = true;
        const myGen = buildGen;
        const bootDelay = window.__siteSeamlessReady ? 420 : 320;
        if (defer3dTimer) { clearTimeout(defer3dTimer); defer3dTimer = 0; }
        defer3dTimer = setTimeout(async () => {
          defer3dTimer = 0;
          if (myGen !== buildGen || (window.__isChapterActive && !window.__isChapterActive('p01'))) {
            modsLoading = false;
            return;
          }
          try {
            await loadThreeBundleAsync();
            THREE = window.__THREE160;
            RoomEnvironment = window.__RoomEnvironment;
            FontLoader = window.__FontLoader;
            TextGeometry = window.__TextGeometry;
            modsLoading = false;
            if (!THREE || typeof THREE.WebGLRenderer !== 'function') {
              modsFailed = true;
              fail();
              return;
            }
            if (myGen === buildGen && (!window.__isChapterActive || window.__isChapterActive('p01'))) {
              requestAnimationFrame(() => {
                if (myGen === buildGen && (!window.__isChapterActive || window.__isChapterActive('p01'))) {
                  initScene();
                }
              });
            }
          } catch (err) {
            modsLoading = false;
            modsFailed = true;
            fail();
          }
        }, bootDelay);
      }

      
      if (stage) {
        stage.addEventListener('pointerdown', (e) => {
          dragging = true; lastX = e.clientX; lastY = e.clientY; lastInteract = Date.now();
          try { stage.setPointerCapture(e.pointerId); } catch (err) {}
        });
        stage.addEventListener('pointermove', (e) => {
          const nx = (e.clientX / (window.innerWidth || 1) - 0.5);
          const ny = (e.clientY / (window.innerHeight || 1) - 0.5);
          if (!dragging) {
            if (!reduced) {
              px = nx; py = ny;
              applyFallbackTilt(nx, ny);
            }
            return;
          }
          velY += (e.clientX - lastX) * 0.004;
          velX += (e.clientY - lastY) * 0.004;
          px = nx; py = ny;
          applyFallbackTilt(nx, ny);
          lastX = e.clientX; lastY = e.clientY; lastInteract = Date.now();
        });
        const endDrag = () => { dragging = false; };
        stage.addEventListener('pointerup', endDrag);
        stage.addEventListener('pointercancel', endDrag);
        if (section && !reduced) {
          section.addEventListener('pointermove', (e) => {
            if (!window.__isChapterActive || !window.__isChapterActive('p01')) return;
            const nx = (e.clientX / (window.innerWidth || 1) - 0.5);
            const ny = (e.clientY / (window.innerHeight || 1) - 0.5);
            px = nx; py = ny;
            applyFallbackTilt(nx, ny);
          }, { passive: true });
        }

        let tapX = 0, tapY = 0, tapT = 0;
        stage.addEventListener('pointerdown', (e) => { tapX = e.clientX; tapY = e.clientY; tapT = Date.now(); });
        stage.addEventListener('pointerup', (e) => {
          if (Date.now() - tapT > 350) return;
          if (Math.hypot(e.clientX - tapX, e.clientY - tapY) > 10) return;
          if (!renderer || !camera || !group || !raycaster || !pointerNDC) {
            applyTint();
            window.__p01Burst && window.__p01Burst(e.clientX, e.clientY, 5);
            return;
          }
          const rect = renderer.domElement.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          pointerNDC.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
          raycaster.setFromCamera(pointerNDC, camera);
          const hits = raycaster.intersectObjects(group.children, true);
          if (hits.length > 0) {
            applyTint();
            bounceT = 0;
            lastInteract = Date.now();
            window.__p01Burst && window.__p01Burst(e.clientX, e.clientY, 6);
          } else {
            window.__p01Burst && window.__p01Burst(e.clientX, e.clientY, 4);
          }
        });
      }

      if (btnSpin) {
        btnSpin.addEventListener('click', () => {
          lastInteract = Date.now();
          if (!group || !renderer) return;
          if (reduced) { group.rotation.y += Math.PI; render(); }
          else velY += 0.9;
        });
      }

      
      const bgVideo = document.getElementById('p01-bg-video');
      const bgVideoToggle = document.getElementById('p01VideoToggle');
      const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      let bgReduced = reduced;
      let bgSrcAttached = false;
      let bgFailed = false;
      let bgUserPaused = false;
      let bgDeferTimer = 0;
      let bgRetryBound = false;
      let bgErrTimer = 0;
      let bgWatchdogTimer = 0;
      let bgErrRetries = 0;
      const BG_MAX_RETRIES = 4;
      const BG_RETRY_DELAYS = [1000, 2500, 5000, 8000];
      let bgLastWatchTime = -1;
      let bgStuckTicks = 0;

      function isBgPlaying() {
        return !!(bgVideo && !bgVideo.paused && !bgVideo.ended && bgVideo.readyState >= 2);
      }

      function syncBgToggleUi(isPlaying) {
        if (!bgVideoToggle) return;
        bgVideoToggle.innerHTML = isPlaying
          ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="9" y1="6" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="18"/></svg>'
          : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="8 5 19 12 8 19 8 5"/></svg>';
        bgVideoToggle.setAttribute('aria-label', isPlaying ? '场景示例' : '示例文字');
      }

      function clearBgErrTimer() {
        if (bgErrTimer) { clearTimeout(bgErrTimer); bgErrTimer = 0; }
      }

      function stopBgWatchdog() {
        if (bgWatchdogTimer) { clearInterval(bgWatchdogTimer); bgWatchdogTimer = 0; }
        bgLastWatchTime = -1;
        bgStuckTicks = 0;
      }

      function unbindBgRetry() {
        if (!bgRetryBound) return;
        bgRetryBound = false;
        document.removeEventListener('touchend', onBgRetryGesture, true);
        document.removeEventListener('click', onBgRetryGesture, true);
        document.removeEventListener('WeixinJSBridgeReady', onBgRetryGesture, false);
      }

      function onBgRetryGesture(e) {
        if (bgReduced || bgUserPaused || (window.__isChapterActive && !window.__isChapterActive('p01'))) {
          unbindBgRetry();
          return;
        }
        if (e && e.target && e.target.closest && e.target.closest('#p01VideoToggle')) return;
        if (isBgPlaying()) {
          bgVideo.classList.add('is-ready');
          syncBgToggleUi(true);
          unbindBgRetry();
          return;
        }
        bgFailed = false;
        playBgVideoNow();
      }

      function bindBgRetry() {
        if (bgRetryBound || bgReduced || bgUserPaused) return;
        if (window.__isChapterActive && !window.__isChapterActive('p01')) return;
        bgRetryBound = true;
        document.addEventListener('touchend', onBgRetryGesture, { capture: true, passive: true });
        document.addEventListener('click', onBgRetryGesture, { capture: true, passive: true });
        document.addEventListener('WeixinJSBridgeReady', onBgRetryGesture, false);
      }

      function attachBgSource(forceReload) {
        if (!bgVideo) return false;
        bindBgVideoOnce();
        const ds = bgVideo.getAttribute('data-src');
        if (!ds) return false;
        const curSrc = bgVideo.getAttribute('src') || '';
        const broken = !!(bgVideo.error || bgVideo.networkState === 3 || bgVideo.networkState === 0 || (bgVideo.networkState === 1 && bgVideo.readyState === 0));
        if (curSrc && !forceReload && !broken) {
          bgSrcAttached = true;
          if (bgVideo.preload !== 'auto') bgVideo.preload = 'auto';
          return true;
        }
        bgVideo.style.display = '';
        bgVideo.removeAttribute('loading');
        bgVideo.preload = 'auto';
        const target = (forceReload && bgErrRetries > 1) ? (ds + (ds.indexOf('?') === -1 ? '?' : '&') + 'rt=' + Date.now()) : ds;
        bgVideo.src = target;
        bgSrcAttached = true;
        try { bgVideo.load(); } catch (e) {}
        return true;
      }

      function startBgWatchdog() {
        stopBgWatchdog();
        if (!bgVideo || bgReduced || bgUserPaused) return;
        bgWatchdogTimer = setInterval(() => {
          if (bgReduced || bgUserPaused || (window.__isChapterActive && !window.__isChapterActive('p01'))) {
            stopBgWatchdog();
            return;
          }
          const ct = (bgVideo.currentTime && isFinite(bgVideo.currentTime)) ? bgVideo.currentTime : 0;
          if (isBgPlaying() && ct > bgLastWatchTime + 0.02) {
            bgLastWatchTime = ct;
            bgStuckTicks = 0;
            bgVideo.classList.add('is-ready');
            syncBgToggleUi(true);
            unbindBgRetry();
            return;
          }
          bgStuckTicks++;
          const broken = !!(bgVideo.error || bgVideo.networkState === 3 || bgVideo.networkState === 0 || (bgVideo.networkState === 1 && bgVideo.readyState === 0));
          if (broken || (bgStuckTicks >= 2 && bgVideo.readyState < 2 && bgVideo.networkState !== 2)) {
            attachBgSource(true);
          }
          if (bgVideo.paused || bgStuckTicks >= 2) {
            bindBgRetry();
            playBgVideoNow();
          }
        }, 3500);
      }

      function bindBgVideoOnce() {
        if (!bgVideo || bgVideo.__p01Bound) return;
        bgVideo.__p01Bound = true;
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
        const onBgReady = () => {
          bgFailed = false;
          bgVideo.style.display = '';
          bgVideo.classList.add('is-ready');
          if (!window.__isChapterActive || window.__isChapterActive('p01')) {
            if (!bgReduced && !bgUserPaused && !isBgPlaying()) playBgVideoNow();
          } else {
            try { bgVideo.pause(); } catch (e) {}
          }
        };
        bgVideo.addEventListener('loadeddata', onBgReady);
        bgVideo.addEventListener('canplay', onBgReady);
        bgVideo.addEventListener('canplaythrough', onBgReady);
        bgVideo.addEventListener('playing', () => {
          if (bgReduced || bgUserPaused || (window.__isChapterActive && !window.__isChapterActive('p01'))) {
            try { bgVideo.pause(); } catch (e) {}
            return;
          }
          clearBgErrTimer();
          bgFailed = false;
          bgErrRetries = 0;
          bgStuckTicks = 0;
          unbindBgRetry();
          bgVideo.style.display = '';
          bgVideo.classList.add('is-ready');
          syncBgToggleUi(true);
        });
        bgVideo.addEventListener('timeupdate', () => {
          if (isBgPlaying() && (!window.__isChapterActive || window.__isChapterActive('p01'))) {
            bgStuckTicks = 0;
            bgVideo.classList.add('is-ready');
            syncBgToggleUi(true);
            unbindBgRetry();
          }
        });
        bgVideo.addEventListener('stalled', () => {
          if (!bgReduced && !bgUserPaused) bindBgRetry();
        });
        bgVideo.addEventListener('waiting', () => {
          if (!bgReduced && !bgUserPaused) bindBgRetry();
        });
        bgVideo.addEventListener('pause', () => {
          syncBgToggleUi(false);
          if (!bgReduced && !bgUserPaused && (!window.__isChapterActive || window.__isChapterActive('p01'))) {
            bindBgRetry();
          }
        });
        bgVideo.addEventListener('error', () => {
          clearBgErrTimer();
          bgVideo.classList.remove('is-ready');
          syncBgToggleUi(false);
          if (bgReduced || bgUserPaused || (window.__isChapterActive && !window.__isChapterActive('p01'))) {
            bgSrcAttached = false;
            return;
          }
          if (bgErrRetries < BG_MAX_RETRIES) {
            const delay = BG_RETRY_DELAYS[Math.min(bgErrRetries, BG_RETRY_DELAYS.length - 1)];
            bgErrRetries++;
            bindBgRetry();
            bgErrTimer = setTimeout(() => {
              bgErrTimer = 0;
              if (bgReduced || bgUserPaused || (window.__isChapterActive && !window.__isChapterActive('p01'))) return;
              attachBgSource(true);
              playBgVideoNow();
            }, delay);
            return;
          }
          bgFailed = true;
          bindBgRetry();
        });
      }

      function playBgVideoNow() {
        if (!bgVideo) return;
        bindBgVideoOnce();
        if (window.__isChapterActive && !window.__isChapterActive('p01')) {
          try { bgVideo.pause(); } catch (e) {}
          return;
        }
        if (bgReduced || bgUserPaused) {
          try { bgVideo.pause(); } catch (e) {}
          syncBgToggleUi(false);
          return;
        }
        if (!attachBgSource(false)) return;
        bindBgRetry();
        startBgWatchdog();
        try {
          bgVideo.muted = true;
          if (bgVideo.readyState >= 2) bgVideo.classList.add('is-ready');
          const pr = bgVideo.play();
          if (pr && typeof pr.then === 'function') {
            pr.then(() => {
              if (bgReduced || bgUserPaused || (window.__isChapterActive && !window.__isChapterActive('p01'))) {
                try { bgVideo.pause(); } catch (e) {}
                return;
              }
              if (isBgPlaying()) {
                unbindBgRetry();
                bgVideo.classList.add('is-ready');
                syncBgToggleUi(true);
              }
            }, () => {
              syncBgToggleUi(false);
              bindBgRetry();
            });
          }
        } catch (e) {
          syncBgToggleUi(false);
          bindBgRetry();
        }
      }

      function scheduleBgVideo() {
        if (!bgVideo || bgReduced || bgUserPaused) {
          syncBgToggleUi(false);
          return;
        }
        bgFailed = false;
        bgErrRetries = 0;
        if (bgSrcAttached) {
          playBgVideoNow();
          return;
        }
        if (bgDeferTimer) { clearTimeout(bgDeferTimer); bgDeferTimer = 0; }
        
        const delay = window.__siteSeamlessReady ? 200 : 120;
        bgDeferTimer = setTimeout(() => {
          bgDeferTimer = 0;
          playBgVideoNow();
        }, delay);
      }

      function pauseBgVideo() {
        if (bgDeferTimer) { clearTimeout(bgDeferTimer); bgDeferTimer = 0; }
        clearBgErrTimer();
        stopBgWatchdog();
        unbindBgRetry();
        if (!bgVideo) return;
        try { bgVideo.pause(); } catch (e) {}
        syncBgToggleUi(false);
      }

      if (motionQuery && typeof motionQuery.addEventListener === 'function') {
        motionQuery.addEventListener('change', (ev) => {
          bgReduced = !!ev.matches;
          if (bgReduced) pauseBgVideo();
          else if ((!window.__isChapterActive || window.__isChapterActive('p01')) && !bgUserPaused) scheduleBgVideo();
        });
      }

      if (bgVideoToggle && bgVideo) {
        syncBgToggleUi(!bgReduced);
        bgVideoToggle.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!bgSrcAttached || bgVideo.paused || !isBgPlaying()) {
            bgUserPaused = false;
            bgVideo.__userPaused = false;
            bgFailed = false;
            bgErrRetries = 0;
            playBgVideoNow();
          } else {
            bgUserPaused = true;
            bgVideo.__userPaused = true;
            pauseBgVideo();
          }
        });
      }

      function enterP01() {
        ensureModulesAndEnter();
        scheduleBgVideo();
      }

      function leaveP01() {
        pauseBgVideo();
        disposeScene();
      }

      if (!section || !stage) {
        fail();
      } else if (window.__registerChapter) {
        window.__registerChapter('p01', {
          enter: enterP01,
          leave: leaveP01,
          resize: () => { resize(); if (reduced) render(); }
        });
      } else {
        enterP01();
      }
    } catch (err) {
      var sec = document.getElementById('p01');
      if (sec) {
        sec.classList.add('no-webgl');
        sec.classList.remove('p01-3d-ready');
      }
    }
  })();
