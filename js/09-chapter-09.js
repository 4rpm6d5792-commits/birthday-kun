

  (function () {
    try {
      var MAX_PETALS = 30;
      var COLORS = ['#f97ba3', '#ffd6d6', '#ffb6c1', '#e88ca0', '#f5a3b7'];
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      function alive() { return document.querySelectorAll('.p01-petal').length; }
      function makePetal(x, y, cls) {
        if (reduced) return null;
        if (alive() >= MAX_PETALS) return null;
        var p = document.createElement('span');
        p.className = 'p01-petal ' + cls;
        p.setAttribute('aria-hidden', 'true');
        p.style.left = x + 'px';
        p.style.top = y + 'px';
        p.style.background = 'linear-gradient(135deg,' + COLORS[Math.floor(Math.random() * COLORS.length)] + ',' + COLORS[Math.floor(Math.random() * COLORS.length)] + ')';
        p.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
        p.style.setProperty('--dy', (Math.random() * -90 - 20) + 'px');
        p.style.setProperty('--rot', (Math.random() * 360) + 'deg');
        p.style.setProperty('--sway', (Math.random() * 120 - 60) + 'px');
        p.addEventListener('animationend', function () { p.remove(); });
        document.body.appendChild(p);
        return p;
      }
      window.__p01Burst = function (x, y, n) {
        for (var i = 0; i < n; i++) makePetal(x + (Math.random() * 24 - 12), y + (Math.random() * 24 - 12), 'fly');
      };
      window.__p01Rain = function () {
        if (reduced) return;
        for (var i = 0; i < 24; i++) {
          (function (i) {
            setTimeout(function () {
              if (window.__isChapterActive && !window.__isChapterActive('p01')) return;
              makePetal(Math.random() * window.innerWidth, -20, 'fall');
            }, i * 90);
          })(i);
        }
      };
      var section = document.getElementById('p01');
      if (!section) return;
      var downX = 0, downY = 0, downT = 0;
      section.addEventListener('pointerdown', function (e) {
        downX = e.clientX; downY = e.clientY; downT = Date.now();
      });
      section.addEventListener('pointerup', function (e) {
        if (e.target.closest('button, a')) return;
        if (Date.now() - downT > 350) return;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10) return;
        if (e.target.closest('.p01-stage')) return;
        window.__p01Burst(e.clientX, e.clientY, 4);
      });
      var btnPetals = document.getElementById('p01-btn-petals');
      if (btnPetals) btnPetals.addEventListener('click', function () { window.__p01Rain(); });
    } catch (e) {}
  })();
