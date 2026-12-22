
(function () {
  'use strict';

  var MAX_LEN = 500;
  var section = document.getElementById('p06');
  var form = document.getElementById('wishForm');
  var paper = document.getElementById('wishPaper');
  var input = document.getElementById('wishInput');
  var seal = document.getElementById('wishSeal');
  var sealLabel = document.getElementById('wishSealLabel');
  var msg = document.getElementById('wishMsg');
  var count = document.getElementById('wishCount');
  var meterFill = document.getElementById('wishMeterFill');
  var stampDate = document.getElementById('wishStampDate');
  var capsuleStage = document.getElementById('wishCapsuleStage');
  var glass = section ? section.querySelector('.wish-glass') : null;
  var inputWrap = section ? section.querySelector('.wish-input-wrap') : null;

  if (!paper || !input || !seal) return;

  var isSubmitting = false;
  var hasSealedWish = false;
  var wishLoaded = false;
  var wishFetching = false;
  var revision = 0;
  var timers = [];
  var defaultPaperText = (paper.textContent && paper.textContent.trim())
    ? paper.textContent
    : '这里是示例文字，可替换成你自己的内容。';
  var defaultStampDate = (stampDate && stampDate.textContent && stampDate.textContent.trim())
    ? stampDate.textContent
    : '这里是示例文字，可替换成你自己的内容。';

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function scheduleTimer(fn, delay) {
    var id = setTimeout(function () {
      var idx = timers.indexOf(id);
      if (idx !== -1) timers.splice(idx, 1);
      fn();
    }, delay);
    timers.push(id);
    return id;
  }

  function clearTimers() {
    while (timers.length) {
      clearTimeout(timers.pop());
    }
  }

  function setSealText(label) {
    if (sealLabel) {
      sealLabel.textContent = label;
    } else {
      seal.textContent = label;
    }
  }

  function setMsg(text, kind) {
    if (!msg) return;
    msg.textContent = text || '';
    msg.classList.remove('is-ok', 'is-err');
    if (kind === 'ok') msg.classList.add('is-ok');
    else if (kind === 'err') msg.classList.add('is-err');
  }

  function formatDateParts(rawAt) {
    var d = rawAt ? new Date(rawAt) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    var y = d.getFullYear();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    var mm = m < 10 ? '0' + m : '' + m;
    var dd = day < 10 ? '0' + day : '' + day;
    return {
      cn: y + ' 占位标题 ' + m + ' 章节示例 ' + day + ' 占位标题',
      dot: y + '.' + mm + '.' + dd
    };
  }

  function updateCount() {
    var len = input.value.trim().length;
    if (count) {
      count.textContent = len + ' / ' + MAX_LEN;
      count.classList.toggle('is-near-limit', len >= 450);
    }
    if (meterFill) {
      var pct = Math.min(100, (len / MAX_LEN) * 100);
      meterFill.style.width = pct.toFixed(1) + '%';
    }
  }

  function showWish(wish, justSealed, keepDraft) {
    if (wish && typeof wish.text === 'string' && wish.text.trim()) {
      var cleanText = wish.text;
      var dateInfo = formatDateParts(wish.at);
      hasSealedWish = true;
      paper.textContent = cleanText;
      paper.classList.remove('empty');
      paper.classList.toggle('is-long', cleanText.length > 36 || cleanText.indexOf('\n') !== -1);
      paper.scrollTop = 0;

      if (!keepDraft) input.value = cleanText;
      input.removeAttribute('aria-invalid');
      updateCount();

      if (section) section.classList.add('is-sealed');
      if (stampDate) stampDate.textContent = '示例标题 ' + dateInfo.dot;
      setSealText('示例文字');

      if (keepDraft) {
        setMsg('这里是示例文字，可替换成你自己的内容。', 'ok');
      } else if (justSealed) {
        setMsg('这里是示例文字，可替换成你自己的内容 ' + dateInfo.cn + ' 示例标题', 'ok');
      } else {
        setMsg('场景示例 ' + dateInfo.cn + ' 这里是示例文字，可替换成你自己的内容。', 'ok');
      }
    } else {
      hasSealedWish = false;
      paper.textContent = defaultPaperText;
      paper.classList.add('empty');
      paper.classList.remove('is-long');
      if (section) section.classList.remove('is-sealed');
      if (stampDate) stampDate.textContent = defaultStampDate;
      setSealText('占位标题');
    }
  }

  function pulseClass(el, cls, duration) {
    if (!el || prefersReducedMotion()) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    scheduleTimer(function () {
      el.classList.remove(cls);
    }, duration);
  }

  function celebrateSeal() {
    if (prefersReducedMotion()) return;

    pulseClass(seal, 'is-stamping', 480);
    pulseClass(capsuleStage, 'is-sealing', 1250);

    if (typeof window.confetti === 'function') {
      var palette = ['#dda999', '#ab5a4b', '#e9c372', '#f7d8a0', '#fff4e9'];
      var originY = 0.52;
      if (capsuleStage) {
        var rect = capsuleStage.getBoundingClientRect();
        if (rect.height > 0 && window.innerHeight > 0) {
          originY = Math.max(0.25, Math.min(0.75, (rect.top + rect.height * 0.5) / window.innerHeight));
        }
      }
      window.confetti({
        particleCount: 64,
        spread: 72,
        startVelocity: 32,
        origin: { x: 0.5, y: originY },
        colors: palette,
        disableForReducedMotion: true
      });
      scheduleTimer(function () {
        if (typeof window.confetti !== 'function') return;
        window.confetti({
          particleCount: 42,
          angle: 60,
          spread: 56,
          startVelocity: 28,
          origin: { x: 0.18, y: originY + 0.08 },
          colors: palette,
          disableForReducedMotion: true
        });
        window.confetti({
          particleCount: 42,
          angle: 120,
          spread: 56,
          startVelocity: 28,
          origin: { x: 0.82, y: originY + 0.08 },
          colors: palette,
          disableForReducedMotion: true
        });
      }, 240);
    }
  }

  function submitWish() {
    if (isSubmitting) return;

    var text = input.value.trim();
    if (!text) {
      input.setAttribute('aria-invalid', 'true');
      setMsg('这里是示例文字，可替换成你自己的内', 'err');
      pulseClass(inputWrap, 'is-shake', 420);
      input.focus();
      return;
    }
    if (text.length > MAX_LEN) {
      input.setAttribute('aria-invalid', 'true');
      setMsg('这里是示例文字，可替换成你自己的内容。', 'err');
      pulseClass(inputWrap, 'is-shake', 420);
      input.focus();
      return;
    }

    input.removeAttribute('aria-invalid');
    isSubmitting = true;
    var sent = ++revision;
    seal.disabled = true;
    seal.setAttribute('aria-busy', 'true');
    setSealText('盖印中');
    setMsg('这里是示例文字，可替换成你自', '');
    pulseClass(seal, 'is-stamping', 460);

    previewWish('/api/wish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text })
    })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) {
        if (d && d.ok === false) {
          throw new Error(d.error || 'save_failed');
        }
        var saved = (d && d.wish && d.wish.text)
          ? d.wish
          : { text: text, at: new Date().toISOString() };
        wishLoaded = true;
        showWish(saved, true, sent !== revision);
        celebrateSeal();
      })
      .catch(function () {
        setSealText(hasSealedWish ? '示例文字' : '占位标题');
        setMsg('这里是示例文字，可替换成你自', 'err');
      })
      .finally(function () {
        isSubmitting = false;
        seal.disabled = false;
        seal.removeAttribute('aria-busy');
      });
  }

  input.addEventListener('input', function () {
    revision++;
    updateCount();
    if (input.getAttribute('aria-invalid') === 'true' && input.value.trim().length > 0 && input.value.trim().length <= MAX_LEN) {
      input.removeAttribute('aria-invalid');
      if (msg && msg.classList.contains('is-err')) {
        setMsg('', '');
      }
    }
  });


  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.stopPropagation();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      if (e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      submitWish();
    }
  });

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      submitWish();
    });
  } else {
    seal.addEventListener('click', submitWish);
  }

  if (glass) {
    glass.addEventListener('click', function () {
      pulseClass(capsuleStage, 'is-glimmer', 760);
      if (!hasSealedWish) {
        input.focus();
      }
    });
  }

  function setKeyboardOpen(open) {
    if (!document.body) return;
    document.body.classList.toggle('wish-kb-open', !!open);
  }

  input.addEventListener('focus', function () {
    setKeyboardOpen(true);
  });
  input.addEventListener('blur', function () {
    setKeyboardOpen(false);
  });

  function loadWish(isRetry) {
    if (wishFetching) return;
    wishFetching = true;
    previewWish('/api/wish', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) {
        if (wishLoaded || isSubmitting) return;
        wishLoaded = true;
        var remoteWish = d && d.wish ? d.wish : null;
        if (remoteWish || (!hasSealedWish && !input.value.trim())) {
          showWish(remoteWish, false, revision > 0 || !!input.value.trim());
        }
      })
      .catch(function () {
        if (!isRetry && !hasSealedWish && !input.value.trim()) {
          showWish(null, false);
        }
      })
      .finally(function () {
        wishFetching = false;
      });
  }

  if (window.__registerChapter) {
    window.__registerChapter('p06', {
      enter: function () {
        pulseClass(capsuleStage, 'is-glimmer', 760);
        if (!wishLoaded) {
          loadWish(true);
        }
      },
      leave: function () {
        clearTimers();
        setKeyboardOpen(false);
        if (document.activeElement === input) {
          try { input.blur(); } catch (e) {}
        }
        if (capsuleStage) {
          capsuleStage.classList.remove('is-sealing', 'is-glimmer');
        }
        if (seal) seal.classList.remove('is-stamping');
        if (inputWrap) inputWrap.classList.remove('is-shake');
      }
    });
  }

  updateCount();
  loadWish(false);
})();
