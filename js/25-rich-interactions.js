
/* ================= Unified Rich Layer Sync, Ceremonial Transitions & Chapter Interactions ================= */
(function () {
  "use strict";
  try {
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;

  /* 1. P03 postcard ambient backdrop is now lazily synchronized by window.__loadChapterMedia on chapter enter */

  /* 2. Scroll-pin every chapter's .ch-art-bg & .ch-frame-ornament so artwork frames 390x844 cleanly */
  var chapters = Array.prototype.slice.call(document.querySelectorAll(".int-chapter"));
  chapters.forEach(function (sec) {
    var bg = sec.querySelector(".ch-art-bg");
    var frame = sec.querySelector(".ch-frame-ornament");
    var p08Lantern = sec.querySelector(".p08-lantern-layer");
    function syncBg() {
      var topPx = sec.scrollTop + "px";
      if (bg) bg.style.top = topPx;
      if (frame) frame.style.top = (sec.scrollTop + 10) + "px";
      if (p08Lantern) p08Lantern.style.top = topPx;
    }
    sec.addEventListener("scroll", syncBg, { passive: true });
    syncBg();
  });

  /* 3. Lightweight Web Audio pentatonic chime & universal sonic-wave visual ripple */
  var SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  function playNote(freq, vol) {
    try {
      var sharedAC = window.__getAudioContext ? window.__getAudioContext() : null;
      if (!sharedAC) return;
      var now = sharedAC.currentTime;
      var o = sharedAC.createOscillator(), g = sharedAC.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(vol || 0.045, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      o.connect(g); g.connect(sharedAC.destination);
      o.start(now); o.stop(now + 0.46);
    } catch (e) {}
  }

  function spawnSonicRing(x, y, gold) {
    if (reduced) return;
    var el = document.createElement("span");
    el.className = "sonic-ring" + (gold ? " sonic-ring--gold" : "");
    el.setAttribute("aria-hidden", "true");
    el.style.left = x + "px";
    el.style.top = y + "px";
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 650);
  }

  document.addEventListener("pointerdown", function (e) {
    var btn = e.target && e.target.closest && e.target.closest("button, [role=button]");
    if (!btn || !btn.closest('#chapters')) return;
    var isDark = !!(
      (document.getElementById("p10") && document.getElementById("p10").classList.contains("active")) ||
      (document.getElementById("p13") && document.getElementById("p13").classList.contains("active"))
    );
    spawnSonicRing(e.clientX, e.clientY, isDark);
  }, { passive: true });

  /* 4. Ceremonial page-flip shimmer + top progress ribbon synced across ALL flip triggers */
  var progBar = document.getElementById("flipProgressBar");
  var ceremony = document.getElementById("flipCeremony");
  var activeIdx = -1;
  function updateProgressForActive() {
    var idx = 0;
    for (var i = 0; i < chapters.length; i++) {
      if (chapters[i].classList.contains("active")) { idx = i; break; }
    }
    if (progBar) progBar.style.width = (((idx + 1) / chapters.length) * 100).toFixed(2) + "%";
    if (activeIdx !== -1 && idx !== activeIdx) {
      if (ceremony && !reduced) {
        ceremony.classList.remove("sweeping");
        void ceremony.offsetWidth;
        ceremony.classList.add("sweeping");
      }
      playNote(SCALE[idx % SCALE.length], 0.032);
    }
    activeIdx = idx;
  }
  if (typeof MutationObserver === "function") {
    var mo = new MutationObserver(updateProgressForActive);
    chapters.forEach(function (sec) { mo.observe(sec, { attributes: true, attributeFilter: ["class"] }); });
  }
  updateProgressForActive();

  /* 5. P01: 5 Wish Seals with real message reveal */
  var p01Seals = Array.prototype.slice.call(document.querySelectorAll("#p01Seals .p01-seal"));
  var p01Meter = document.getElementById("p01SealMeter");
  var p01WishLine = document.getElementById("p01WishLine");
  var p01Wishes = [
    "这里是示例文字，可替换成你自己的内容",
    "这里是示例文字，可替换成你自己的内容。",
    "这里是示例文字，可替换成你自己的内容。",
    "这里是示例文字，可替换成你自己的内容。",
    "这里是示例文字，可替换成你自己的内容。"
  ];
  var p01Celebrated = false;
  p01Seals.forEach(function (seal, idx) {
    seal.addEventListener("click", function () {
      var lit = seal.classList.toggle("lit");
      seal.setAttribute("aria-pressed", String(lit));
      playNote(SCALE[idx % SCALE.length], 0.055);
      var r = seal.getBoundingClientRect();
      if (window.__p01Burst) window.__p01Burst(r.left + r.width / 2, r.top + r.height / 2, lit ? 8 : 3);
      var cnt = p01Seals.filter(function (s) { return s.classList.contains("lit"); }).length;
      if (p01Meter) p01Meter.textContent = cnt + " / 5";
      if (p01WishLine) {
        if (cnt === p01Seals.length) {
          p01WishLine.textContent = p01Wishes[idx];
          p01Meter.textContent = "5 / 5";
          p01WishLine.classList.add("is-complete");
        } else if (lit) {
          p01WishLine.textContent = p01Wishes[idx];
          p01WishLine.classList.remove("is-complete");
        } else if (cnt === 0) {
          p01WishLine.textContent = "这里是示例文字，可替换成你自己";
          p01WishLine.classList.remove("is-complete");
        }
      }
      if (cnt === p01Seals.length && !p01Celebrated) {
        p01Celebrated = true;
        if (window.__p01Rain) window.__p01Rain();
        if (typeof window.confetti === "function") {
          try { window.confetti({ particleCount: 55, spread: 78, origin: { y: 0.62 }, colors: ["#f97ba3", "#ffd6d6", "#c9a227", "#fff5f8"] }); } catch (err) {}
        }
      }
    });
  });

  /* 8. Bookmark progress */
  var p05Likes = Array.prototype.slice.call(document.querySelectorAll("#p05 .p05-like"));
  var p05Gems = Array.prototype.slice.call(document.querySelectorAll("#p05GemBar .p05-gem"));

  p05Likes.forEach(function (btn, idx) {
    btn.addEventListener("click", function () {
      setTimeout(function () {
        var litCount = 0;
        p05Likes.forEach(function (b, bi) {
          var isLit = b.getAttribute("aria-pressed") === "true";
          if (isLit) litCount++;
          if (p05Gems[bi]) p05Gems[bi].classList.toggle("lit", isLit);
        });
        playNote(SCALE[idx % SCALE.length], 0.05);
        var p05Sub = document.getElementById("p05LikesSub");
        if (p05Sub) {
          p05Sub.textContent = litCount === p05Likes.length
            ? "这里是示例文字，可替换成你自己的内容。"
            : "场景示例 " + litCount + " / " + p05Likes.length + " 示例标题";
        }
      }, 15);
    });
  });

  /* 9. P06: Monument tap cycles 20th-birthday reflections + chime */
  var p06Mon = document.getElementById("monument");
  var p06Sentence = document.getElementById("sentence");
  var p06Lines = [
    "这里是示例文字，可替换成你自己的内容。",
    "这里是示例文字，可替换成你自己的内容。",
    "这里是示例文字，可替换成你自己的内容。",
    "这里是示例文字，可替换成你自己的内容。"
  ];
  var p06Taps = 0;
  if (p06Mon) {
    p06Mon.addEventListener("click", function () {
      p06Taps++;
      playNote(SCALE[p06Taps % SCALE.length], 0.055);
      if (p06Sentence) {
        p06Sentence.textContent = p06Lines[p06Taps % p06Lines.length];
      }
      if (p06Taps % 3 === 0 && typeof window.confetti === "function") {
        try { window.confetti({ particleCount: 48, spread: 80, origin: { y: 0.35 }, colors: ["#f2a0b5", "#e87a9b", "#f5c86c", "#fff5f8"] }); } catch (err) {}
      }
    });
  }

  /* 10. P07: Node lighting + progress dots + all-5 celebration */
  var p07Sec = document.getElementById("p07");
  var p07Nodes = Array.prototype.slice.call(document.querySelectorAll("#p07 .node"));
  var p07Dots = Array.prototype.slice.call(document.querySelectorAll("#p07ProgWrap .p07-prog-dot"));
  var p07Done = false;
  function lightP07Node(idx) {
    var node = p07Nodes[idx];
    if (!node) return;
    node.classList.add("p07-lit");
    if (p07Dots[idx]) p07Dots[idx].classList.add("lit");
    playNote(SCALE[idx % SCALE.length], 0.048);
    var litAll = p07Nodes.every(function (n) { return n.classList.contains("p07-lit"); });
    if (litAll && !p07Done) {
      p07Done = true;
      if (typeof window.confetti === "function") {
        try { window.confetti({ particleCount: 52, spread: 75, origin: { y: 0.72 }, colors: ["#ff8fab", "#e75480", "#f5c86c", "#fff0f5"] }); } catch (err) {}
      }
    }
  }
  p07Nodes.forEach(function (node, idx) {
    node.addEventListener("click", function () { lightP07Node(idx); });
  });
  p07Dots.forEach(function (dot, idx) {
    dot.addEventListener("click", function () {
      lightP07Node(idx);
      if (p07Nodes[idx]) p07Nodes[idx].scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    });
  });

  /* 11. P08: Interactive Rising Sky Lanterns + 3-Lantern Unfold Indicator */
  var p08Sec = document.getElementById("p08");
  var p08LanternLayer = document.getElementById("p08LanternLayer");
  var p08Cards = Array.prototype.slice.call(document.querySelectorAll("#p08 .blessing-card"));
  var p08Ldots = Array.prototype.slice.call(document.querySelectorAll("#p08LanternDots .p08-ldot"));
  var p08AllParade = false;
  var lanternSeq = 0;
  function makeLanternSvg() {
    var gid = "p08LG_" + (++lanternSeq);
    return '<svg viewBox="0 0 36 46" width="34" height="44"><defs><radialGradient id="' + gid + '" cx="50%" cy="62%" r="55%"><stop offset="0%" stop-color="#fff8d6"/><stop offset="55%" stop-color="#ffc37d"/><stop offset="100%" stop-color="#e87a9b"/></radialGradient></defs><path d="M8 10 Q18 2 28 10 L31 28 Q26 36 18 37 Q10 36 5 28 Z" fill="url(#' + gid + ')" stroke="rgba(255,236,184,0.8)" stroke-width="1.2"/><ellipse cx="18" cy="36" rx="6" ry="2.2" fill="#ffe6a8"/><circle cx="18" cy="34" r="3" fill="#fffdf2"/></svg>';
  }

  function launchSkyLantern(xPct) {
    if (reduced || !p08LanternLayer) return;
    if (p08LanternLayer.children.length > 14) p08LanternLayer.firstChild.remove();
    var el = document.createElement("span");
    el.className = "p08-sky-lantern";
    el.innerHTML = makeLanternSvg();
    el.style.left = (typeof xPct === "number" ? xPct : (12 + Math.random() * 76)) + "%";
    el.style.setProperty("--ldur", (5.2 + Math.random() * 2.8).toFixed(2) + "s");
    el.style.setProperty("--lsway", ((Math.random() - 0.5) * 44).toFixed(0) + "px");
    p08LanternLayer.appendChild(el);
    setTimeout(function () { el.remove(); }, 8200);
  }
  if (p08Sec) {
    p08Sec.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button")) return;
      var r = p08Sec.getBoundingClientRect();
      var pct = Math.max(8, Math.min(88, ((e.clientX - r.left) / (r.width || 1)) * 100));
      launchSkyLantern(pct);
      playNote(SCALE[Math.floor(Math.random() * SCALE.length)], 0.038);
    }, { passive: true });
    var p08Surp = document.getElementById("p08-surprise");
    if (p08Surp) {
      p08Surp.addEventListener("click", function () {
        playNote(783.99, 0.05);
        for (var li = 0; li < 3; li++) {
          (function (k) { setTimeout(function () { launchSkyLantern(20 + k * 28 + Math.random() * 8); }, k * 180); })(li);
        }
      });
    }
    p08Cards.forEach(function (card, idx) {
      card.addEventListener("click", function () {
        setTimeout(function () {
          if (card.classList.contains("is-expanded") && p08Ldots[idx]) {
            p08Ldots[idx].classList.add("lit");
            launchSkyLantern(22 + idx * 26);
            playNote(SCALE[idx + 1], 0.048);
          }
          var allLit = p08Ldots.every(function (d) { return d.classList.contains("lit"); });
          if (allLit && !p08AllParade) {
            p08AllParade = true;
            for (var pi = 0; pi < 5; pi++) {
              (function (k) { setTimeout(function () { launchSkyLantern(12 + k * 18); }, k * 220); })(pi);
            }
            if (typeof window.confetti === "function") {
              try { window.confetti({ particleCount: 45, spread: 74, origin: { y: 0.55 }, colors: ["#ff8fab", "#ffd877", "#e75480", "#fff5f8"] }); } catch (err) {}
            }
          }
        }, 20);
      });
    });
  }

  /* 12. P09: Line highlight chimes */
  document.querySelectorAll("#p09 .p09-line").forEach(function (ln, idx) {
    ln.addEventListener("click", function () { playNote(SCALE[idx + 2], 0.048); });
  });

  /* 13. P12: Interactive Seal Stamp Burst + Card Sheen + Subtle 3D Parallax Tilt */
  var p12Stamp = document.querySelector("#p12 .p12-stamp-mini");
  var p12Card = document.getElementById("p12Bcard");
  if (p12Stamp) {
    p12Stamp.setAttribute("role", "button");
    p12Stamp.setAttribute("tabindex", "0");
    p12Stamp.setAttribute("aria-label", "示例标题");
    function hitStamp() {
      playNote(880, 0.055);
      if (typeof window.confetti === "function") {
        try { window.confetti({ particleCount: 28, spread: 60, origin: { y: 0.65 }, colors: ["#d6336c", "#ff7aa8", "#ffd166", "#fff0f5"] }); } catch (err) {}
      }
    }
    p12Stamp.addEventListener("click", hitStamp);
    p12Stamp.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hitStamp(); } });
  }
  if (p12Card && finePointer && !reduced) {
    p12Card.addEventListener("pointermove", function (e) {
      var r = p12Card.getBoundingClientRect();
      var px = (e.clientX - r.left) / (r.width || 1);
      var py = (e.clientY - r.top) / (r.height || 1);
      var rx = (py - 0.5) * -6;
      var ry = (px - 0.5) * 6;
      p12Card.style.setProperty("--sheen-x", (px * 100).toFixed(1) + "%");
      p12Card.style.setProperty("--sheen-y", (py * 100).toFixed(1) + "%");
      p12Card.style.transform = "perspective(900px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg)";
    });
    p12Card.addEventListener("pointerleave", function () { p12Card.style.transform = ""; });
  }
  if (p12Stamp) {
    p12Stamp.addEventListener("click", function () {
      p12Stamp.classList.remove("is-stamped");
      void p12Stamp.offsetWidth;
      p12Stamp.classList.add("is-stamped");
    });
  }

  /* 14. Unified Polaroid Photo Lightbox (P05 / P07 photos) */
  var photoLb = document.getElementById("photoLightbox");
  var photoLbImg = document.getElementById("photoLbImg");
  var photoLbIdx = document.getElementById("photoLbIdx");
  var photoLbPrev = document.getElementById("photoLbPrev");
  var photoLbNext = document.getElementById("photoLbNext");
  var photoLbClose = document.getElementById("photoLbClose");
  var lbKeys = [], lbCur = 0;

  function renderPhotoLb() {
    if (!photoLbImg || !lbKeys.length) return;
    var k = lbKeys[lbCur];
    var src = window.__resolvePhoto ? window.__resolvePhoto(k) : "";
    if (src) {
      photoLbImg.style.maxWidth=k==='childhood-1'?'min(100%, 212px)':'100%';
      photoLbImg.src=src;
    }
    if (photoLbIdx) photoLbIdx.textContent = "0" + (lbCur + 1) + " / 0" + lbKeys.length;
    if (photoLbPrev) photoLbPrev.style.visibility = lbKeys.length > 1 ? "visible" : "hidden";
    if (photoLbNext) photoLbNext.style.visibility = lbKeys.length > 1 ? "visible" : "hidden";
  }
  function closePhotoLb() {
    if (!photoLb || photoLb.hidden) return;
    photoLb.hidden = true;
    if (photoLbImg) photoLbImg.removeAttribute("src");
    if (window.__setModalOpen) window.__setModalOpen(false);
  }
  window.__openPhotoLightbox = function (keys, startIdx) {
    if (!photoLb || !Array.isArray(keys) || !keys.length) return;
    lbKeys = keys.slice();
    lbCur = Math.max(0, Math.min(lbKeys.length - 1, startIdx || 0));
    renderPhotoLb();
    photoLb.hidden = false;
    if (window.__setModalOpen) window.__setModalOpen(true);
    playNote(SCALE[lbCur % SCALE.length], 0.042);
    if (photoLbClose) photoLbClose.focus();
  };
  if (photoLb) {
    if (photoLb.parentNode !== document.body) document.body.appendChild(photoLb);
    photoLb.addEventListener("click", function (e) { if (e.target === photoLb) closePhotoLb(); });
    if (photoLbClose) photoLbClose.addEventListener("click", closePhotoLb);
    if (photoLbPrev) photoLbPrev.addEventListener("click", function () {
      if (lbKeys.length < 2) return;
      lbCur = (lbCur - 1 + lbKeys.length) % lbKeys.length;
      playNote(SCALE[lbCur % SCALE.length], 0.04);
      renderPhotoLb();
    });
    if (photoLbNext) photoLbNext.addEventListener("click", function () {
      if (lbKeys.length < 2) return;
      lbCur = (lbCur + 1) % lbKeys.length;
      playNote(SCALE[lbCur % SCALE.length], 0.04);
      renderPhotoLb();
    });
    document.addEventListener("keydown", function (e) {
      if (photoLb.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); closePhotoLb(); }
      else if (e.key === "ArrowLeft" && lbKeys.length > 1) { lbCur = (lbCur - 1 + lbKeys.length) % lbKeys.length; renderPhotoLb(); }
      else if (e.key === "ArrowRight" && lbKeys.length > 1) { lbCur = (lbCur + 1) % lbKeys.length; renderPhotoLb(); }
    });
  }

  /* 15. Universal 3D Specular Tilt on .fx-tilt-3d cards (fine pointers, active chapter only) */
  if (finePointer && !reduced) {
    document.querySelectorAll(".fx-tilt-3d").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var sec = el.closest(".int-chapter");
        if (sec && !sec.classList.contains("active")) return;
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / (r.width || 1);
        var py = (e.clientY - r.top) / (r.height || 1);
        el.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
        el.style.setProperty("--my", (py * 100).toFixed(1) + "%");
        el.classList.add("is-tilting");
        if (!el.classList.contains("viewer") && !el.classList.contains("p05-fan-side")) {
          var rx = (py - 0.5) * -6;
          var ry = (px - 0.5) * 6;
          el.style.transform = "perspective(800px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg)";
        }
      }, { passive: true });
      el.addEventListener("pointerleave", function () {
        el.classList.remove("is-tilting");
        if (!el.classList.contains("viewer") && !el.classList.contains("p05-fan-side")) {
          el.style.transform = "";
        }
      });
    });
  }

  /* 16. P01: Long-Press 3D Stage Golden Vortex Burst + All-5 Title Halo */
  var p01Sec = document.getElementById("p01");
  var p01Stage = document.getElementById("p01-stage");
  if (p01Stage && p01Sec) {
    var p01HoldTimer = 0;
    function cancelP01Hold() {
      if (p01HoldTimer) { clearTimeout(p01HoldTimer); p01HoldTimer = 0; }
      p01Stage.classList.remove("is-charging");
    }
    p01Stage.addEventListener("pointerdown", function () {
      if (!p01Sec.classList.contains("active")) return;
      p01Stage.classList.add("is-charging");
      p01HoldTimer = setTimeout(function () {
        p01HoldTimer = 0;
        p01Stage.classList.remove("is-charging");
        if (!p01Sec.classList.contains("active")) return;
        playNote(880, 0.058);
        var spinBtn = document.getElementById("p01-btn-spin");
        if (spinBtn) spinBtn.click();
        if (window.__p01Rain) window.__p01Rain();
        if (typeof window.confetti === "function") {
          try { window.confetti({ particleCount: 44, spread: 80, origin: { y: 0.45 }, colors: ["#f97ba3", "#ffd6d6", "#f5c86c", "#fff5f8"] }); } catch (err) {}
        }
      }, 520);
    }, { passive: true });
    p01Stage.addEventListener("pointermove", function (e) { if (Math.abs(e.movementX) > 2) cancelP01Hold(); }, { passive: true });
    p01Stage.addEventListener("pointerup", cancelP01Hold, { passive: true });
    p01Stage.addEventListener("pointercancel", cancelP01Hold, { passive: true });
    p01Stage.addEventListener("pointerleave", cancelP01Hold, { passive: true });
  }
  p01Seals.forEach(function (seal) {
    seal.addEventListener("click", function () {
      var allOn = p01Seals.every(function (s) { return s.classList.contains("lit"); });
      if (p01Sec) p01Sec.classList.toggle("p01-all-lit", allOn);
    });
  });

  /* 17. P02: Holographic Ticket Foil Sheen + All-3 Balloons Clear Celebration */
  var p02Sec = document.getElementById("p02");
  var p02Ticket = document.getElementById("p02-ticket");
  if (p02Ticket && finePointer && !reduced) {
    p02Ticket.addEventListener("pointermove", function (e) {
      var r = p02Ticket.getBoundingClientRect();
      var fx = (((e.clientX - r.left) / (r.width || 1)) - 0.5) * 42;
      var fy = (((e.clientY - r.top) / (r.height || 1)) - 0.5) * 26;
      p02Ticket.style.setProperty("--foil-x", fx.toFixed(1) + "%");
      p02Ticket.style.setProperty("--foil-y", fy.toFixed(1) + "%");
    }, { passive: true });
  }
  if (p02Sec) {
    var p02Balloons = Array.prototype.slice.call(p02Sec.querySelectorAll(".p02-balloon"));
    var p02ResetBtn = document.getElementById("p02-reset");
    var p02ClearFired = false;
    p02Balloons.forEach(function (b, bi) {
      b.addEventListener("click", function () {
        playNote(SCALE[bi % SCALE.length], 0.048);
        setTimeout(function () {
          var popped = p02Balloons.filter(function (el) { return el.classList.contains("popped") || el.disabled; }).length;
          if (popped >= p02Balloons.length && !p02ClearFired) {
            p02ClearFired = true;
            p02Sec.classList.add("p02-balloons-clear");
            playNote(1046.5, 0.055);
            if (typeof window.confetti === "function") {
              try { window.confetti({ particleCount: 42, spread: 72, origin: { y: 0.42 }, colors: ["#ff5c8a", "#ff8fab", "#f5c86c", "#fff5f8"] }); } catch (err) {}
            }
          }
        }, 40);
      });
    });
    if (p02ResetBtn) {
      p02ResetBtn.addEventListener("click", function () {
        p02ClearFired = false;
        p02Sec.classList.remove("p02-balloons-clear");
      });
    }
  }

  /* 18. P03: Travel Arc Glow */
  var p03Sec = document.getElementById("p03");
  var p03TravelBtn = document.getElementById("p03-travel");
  if (p03Sec && p03TravelBtn) {
    p03TravelBtn.addEventListener("click", function () {
      playNote(659.25, 0.045);
      p03Sec.classList.add("p03-traveling");
      setTimeout(function () { p03Sec.classList.remove("p03-traveling"); }, 1400);
    });
  }

  /* 19. P06: Long-Press Monument Astrolabe Overdrive + Supernova */
  var p06Sec = document.getElementById("p06");
  if (p06Mon && p06Sec) {
    var p06Hold = 0;
    function stopP06Hold() {
      if (p06Hold) { clearTimeout(p06Hold); p06Hold = 0; }
      p06Sec.classList.remove("p06-overdrive");
    }
    p06Mon.addEventListener("pointerdown", function () {
      if (!p06Sec.classList.contains("active")) return;
      p06Sec.classList.add("p06-overdrive");
      p06Hold = setTimeout(function () {
        p06Hold = 0;
        if (!p06Sec.classList.contains("active")) return;
        playNote(1046.5, 0.06);
        if (typeof window.confetti === "function") {
          try { window.confetti({ particleCount: 60, spread: 88, origin: { y: 0.36 }, colors: ["#f2a0b5", "#e87a9b", "#f5c86c", "#fff5f8"] }); } catch (err) {}
        }
        setTimeout(function () { p06Sec.classList.remove("p06-overdrive"); }, 1200);
      }, 500);
    }, { passive: true });
    p06Mon.addEventListener("pointerup", stopP06Hold, { passive: true });
    p06Mon.addEventListener("pointercancel", stopP06Hold, { passive: true });
    p06Mon.addEventListener("pointerleave", stopP06Hold, { passive: true });
  }

  /* 20. P07: Mark All-5 Timeline Spine Radiant */
  if (p07Sec) {
    p07Nodes.forEach(function (n) {
      n.addEventListener("click", function () {
        if (p07Nodes.every(function (x) { return x.classList.contains("p07-lit"); })) {
          p07Sec.classList.add("p07-all-lit");
        }
      });
    });
  }

  /* 21. P08: Long-Press Blank Space Releases Synchronized 3-Lantern Cluster */
  if (p08Sec) {
    var p08HoldTimer = 0;
    function cancelP08Hold() { if (p08HoldTimer) { clearTimeout(p08HoldTimer); p08HoldTimer = 0; } }
    p08Sec.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button")) return;
      var r = p08Sec.getBoundingClientRect();
      var basePct = Math.max(18, Math.min(82, ((e.clientX - r.left) / (r.width || 1)) * 100));
      p08HoldTimer = setTimeout(function () {
        p08HoldTimer = 0;
        if (!p08Sec.classList.contains("active")) return;
        playNote(783.99, 0.052);
        [-14, 0, 14].forEach(function (off, oi) {
          setTimeout(function () {
            if (p08Sec.classList.contains("active")) launchSkyLantern(Math.max(8, Math.min(90, basePct + off)));
          }, oi * 140);
        });
      }, 480);
    }, { passive: true });
    p08Sec.addEventListener("pointerup", cancelP08Hold, { passive: true });
    p08Sec.addEventListener("pointercancel", cancelP08Hold, { passive: true });
  }

  /* 22. P09: Letter 3D Tilt + Line Chime Glow + Blessing Button Confetti */
  var p09Letter = document.getElementById("p09-letter");
  var p09Todo = document.getElementById("p09-todo");
  if (p09Letter && finePointer && !reduced) {
    p09Letter.addEventListener("pointermove", function (e) {
      var r = p09Letter.getBoundingClientRect();
      var rx = ((e.clientY - r.top) / (r.height || 1) - 0.5) * -5;
      var ry = ((e.clientX - r.left) / (r.width || 1) - 0.5) * 5;
      p09Letter.style.transform = "perspective(900px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg)";
    }, { passive: true });
    p09Letter.addEventListener("pointerleave", function () { p09Letter.style.transform = ""; });
  }
  document.querySelectorAll("#p09 .p09-line").forEach(function (ln) {
    ln.addEventListener("click", function () {
      ln.classList.add("is-chime");
      setTimeout(function () { ln.classList.remove("is-chime"); }, 900);
    });
  });
  if (p09Todo) {
    p09Todo.addEventListener("click", function () {
      playNote(1046.5, 0.052);
      if (typeof window.confetti === "function") {
        try { window.confetti({ particleCount: 38, spread: 70, origin: { y: 0.6 }, colors: ["#ff8fab", "#d84b79", "#f5c86c", "#fff5f8"] }); } catch (err) {}
      }
    });
  }

  } catch (e) {}
})();
