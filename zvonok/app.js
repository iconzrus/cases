(function () {
  'use strict';

  var CALL = window.CALL;
  var audio = document.getElementById('player');
  var player = document.getElementById('playerPanel');
  var playBtn = document.getElementById('play');
  var labels = {
    cur: document.getElementById('curTime'),
    dur: document.getElementById('durTime'),
    scope: document.getElementById('scope'),
    label: document.getElementById('playerLabel'),
    status: document.getElementById('status')
  };
  var wavewrap = document.getElementById('wavewrap');
  var canvas = document.getElementById('wave');
  var fill = document.getElementById('waveFill');
  var cursor = document.getElementById('waveCursor');
  var linesEl = document.getElementById('lines');
  var factsEl = document.getElementById('facts');
  var exportBtn = document.getElementById('export');
  var cardTitleEl = document.getElementById('cardTitle');
  var pageTitleEl = document.getElementById('pageTitle');

  var segments = [];
  var facts = [];
  var duration = 52.755;
  var wave = [];
  var stopAt = null;
  var fragIndex = null;
  var selectedSeg = null;
  var selectedFact = null;
  var rafId = 0;
  var barRects = [];

  function fmt(t) {
    t = Math.max(0, Math.min(duration, Number(t) || 0));
    var s = Math.floor(t + 0.0005);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- build from data ---------- */
  function init() {
    if (!CALL || !Array.isArray(CALL.segments)) {
      labels.status.textContent = 'Данные расшифровки не загружены';
      return;
    }
    duration = Number(CALL.duration) || (CALL.segments.length ? CALL.segments[CALL.segments.length - 1].end : 0);
    segments = CALL.segments;
    facts = Array.isArray(CALL.facts) ? CALL.facts : [];
    wave = Array.isArray(CALL.wave) ? CALL.wave : [];

    var itemFact = facts.find(function (f) { return f.key === 'item'; });
    if (itemFact && itemFact.value) {
      cardTitleEl.textContent = itemFact.value;
      pageTitleEl.textContent = itemFact.value;
      document.title = itemFact.value + ' — звонок в карточку';
    }
    labels.dur.textContent = fmt(duration);
    wavewrap.setAttribute('aria-valuemax', String(Math.round(duration)));

    renderSegments();
    renderFacts();
    drawWave(0);
    renderProgress();
  }

  function renderSegments() {
    var frag = document.createDocumentFragment();
    segments.forEach(function (seg, i) {
      var li = document.createElement('li');
      li.className = 'line ' + (seg.speaker === 'Клиент' ? 'line--cli' : 'line--mgr');
      li.setAttribute('data-seg', String(i));
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'line__btn';
      btn.setAttribute('aria-label', seg.speaker + ', ' + fmt(seg.start) + ' — ' + fmt(seg.end) + ': ' + seg.text);
      var meta = document.createElement('span');
      meta.className = 'line__meta';
      var who = document.createElement('span');
      who.className = 'line__who';
      who.textContent = seg.speaker;
      var time = document.createElement('span');
      time.className = 'line__time';
      time.textContent = fmt(seg.start) + '–' + fmt(seg.end);
      meta.appendChild(who);
      meta.appendChild(time);
      var txt = document.createElement('span');
      txt.className = 'line__text';
      txt.textContent = seg.text;
      btn.appendChild(meta);
      btn.appendChild(txt);
      btn.addEventListener('click', function () { onSegmentClick(i); });
      li.appendChild(btn);
      frag.appendChild(li);
    });
    linesEl.appendChild(frag);
  }

  function renderFacts() {
    var frag = document.createDocumentFragment();
    facts.forEach(function (f) {
      var row = document.createElement('div');
      row.className = 'fact' + (f.key === 'deadline' ? ' fact--deadline' : '') +
        (f.key === 'question' ? ' fact--question' : '');
      row.setAttribute('data-fact', f.key);
      var main = document.createElement('div');
      main.className = 'fact__main';
      var label = document.createElement('dt');
      label.className = 'fact__label';
      label.textContent = f.label || f.key;
      var val = document.createElement('dd');
      val.className = 'fact__value';
      val.textContent = f.value;
      main.appendChild(label);
      main.appendChild(val);
      row.appendChild(main);

      var hasSrc = typeof f.source === 'number' && segments[f.source];
      var src = document.createElement(hasSrc ? 'button' : 'span');
      if (hasSrc) {
        src.type = 'button';
        src.setAttribute('data-fact', f.key);
        src.setAttribute('aria-label', 'Проиграть цитату: ' + fmt(segments[f.source].start) + ' — ' + fmt(segments[f.source].end));
        src.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.8v8.4L10 6z" fill="currentColor"/></svg>';
        src.appendChild(document.createTextNode(fmt(segments[f.source].start)));
        src.addEventListener('click', function (e) {
          e.stopPropagation();
          onFactSourceClick(f.key);
        });
      } else {
        src.setAttribute('aria-label', 'Нет подтверждения в разговоре');
        src.textContent = 'нет в разговоре';
      }
      src.classList.add('fact__src');
      if (!hasSrc) src.classList.add('fact__src--none');
      row.appendChild(src);
      row.addEventListener('click', function () {
        if (hasSrc) onFactSourceClick(f.key);
      });
      frag.appendChild(row);
    });
    factsEl.appendChild(frag);
  }

  /* ---------- wave ---------- */
  function measureWave() {
    var w = wavewrap.clientWidth || 600;
    var h = wavewrap.clientHeight || 64;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    var n = wave.length || 240;
    var gap = w / n;
    var bw = Math.max(1.2, gap * 0.62);
    barRects = [];
    for (var i = 0; i < n; i++) {
      var amp = wave.length ? clamp(Number(wave[i]) || 0, 0, 1) : 0.1;
      var bh = Math.max(2, amp * (h - 8));
      barRects.push({ x: i * gap + (gap - bw) / 2, w: bw, h: bh });
    }
    canvas.__dpr = dpr;
    canvas.__h = h;
  }

  function drawWave(progress) {
    if (!barRects.length) return;
    var ctx = canvas.getContext('2d');
    var dpr = canvas.__dpr || 1;
    var h = canvas.__h || 64;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var cut = progress * barRects.length;
    for (var i = 0; i < barRects.length; i++) {
      var b = barRects[i];
      var y = (h - b.h) / 2;
      ctx.fillStyle = i < cut ? '#7fe3c4' : 'rgba(214,222,248,.32)';
      var r = Math.min(b.w / 2, 2);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(b.x, y, b.w, b.h, r);
      else ctx.rect(b.x, y, b.w, b.h);
      ctx.fill();
    }
  }

  function renderProgress() {
    var t = clamp(audio.currentTime || 0, 0, duration || 1);
    var ratio = duration ? t / duration : 0;
    var pct = (ratio * 100).toFixed(3) + '%';
    fill.style.width = pct;
    cursor.style.left = pct;
    labels.cur.textContent = fmt(t);
    wavewrap.setAttribute('aria-valuenow', String(Math.round(t)));
    wavewrap.setAttribute('aria-valuetext', fmt(t) + ' из ' + fmt(duration));
    drawWave(ratio);
    updateActive(t);
  }

  function segAtTime(t) {
    var best = -1, bestDist = Infinity;
    for (var i = 0; i < segments.length; i++) {
      var s = segments[i], d = 0;
      if (t < s.start) d = s.start - t;
      else if (t > s.end) d = t - s.end;
      if (d < bestDist) { bestDist = d; best = i; }
    }
    return best;
  }

  function updateActive(t) {
    var idx = segAtTime(t);
    var items = linesEl.querySelectorAll('.line');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('is-active', i === idx);
    }
  }

  /* ---------- selection ---------- */
  function scrollLineIntoView(i, centerOnMobile) {
    var li = linesEl.querySelector('.line[data-seg="' + i + '"]');
    if (!li) return;
    var top = li.getBoundingClientRect().top - linesEl.getBoundingClientRect().top + linesEl.scrollTop;
    var bottom = top + li.offsetHeight;
    var pad = 8;
    if (top - pad < linesEl.scrollTop) {
      linesEl.scrollTo({ top: Math.max(0, top - pad), behavior: 'auto' });
    } else if (bottom + pad > linesEl.scrollTop + linesEl.clientHeight) {
      linesEl.scrollTo({ top: bottom + pad - linesEl.clientHeight, behavior: 'auto' });
    }
    if (centerOnMobile && window.matchMedia('(max-width: 960px)').matches) {
      var r = li.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight;
      if (r.top < 8 || r.bottom > vh - 8) {
        li.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }
  }

  function selectSegment(i) {
    selectedSeg = i;
    var items = linesEl.querySelectorAll('.line');
    for (var k = 0; k < items.length; k++) {
      items[k].classList.toggle('is-selected', k === i);
    }
    var factBtns = factsEl.querySelectorAll('.fact__src[data-fact]');
    for (var f = 0; f < factBtns.length; f++) {
      var key = factBtns[f].getAttribute('data-fact');
      var fact = facts.find(function (x) { return x.key === key; });
      var match = fact && fact.source === i;
      factBtns[f].classList.toggle('is-selected', !!match);
      if (match) selectedFact = key;
    }
    scrollLineIntoView(i, true);
  }

  function selectFact(key) {
    selectedFact = key;
    var factBtns = factsEl.querySelectorAll('.fact__src');
    for (var f = 0; f < factBtns.length; f++) {
      factBtns[f].classList.toggle('is-selected', factBtns[f].getAttribute('data-fact') === key);
    }
  }

  /* ---------- playback ---------- */
  function setPlayingUI(on) {
    player.classList.toggle('is-playing', on);
    playBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    playBtn.setAttribute('aria-label', on ? 'Пауза' : 'Воспроизвести запись');
  }

  function setScope(text, isFragment) {
    labels.scope.textContent = text;
    labels.scope.classList.toggle('is-fragment', !!isFragment);
  }

  function finishFragment() {
    audio.pause();
    try { audio.currentTime = stopAt; } catch (e) {}
    var idx = fragIndex;
    stopAt = null;
    fragIndex = null;
    setPlayingUI(false);
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    renderProgress();
    if (idx != null && segments[idx]) {
      labels.status.textContent = 'Фрагмент ' + fmt(segments[idx].start) + '–' + fmt(segments[idx].end) + ' проигран';
      setScope('выбран фрагмент ' + fmt(segments[idx].start) + '–' + fmt(segments[idx].end), true);
    }
  }

  function tick() {
    rafId = 0;
    if (audio.paused) return;
    var t = audio.currentTime || 0;
    if (stopAt != null && t >= stopAt - 0.01) {
      finishFragment();
      return;
    }
    renderProgress();
    rafId = requestAnimationFrame(tick);
  }

  function runLoop() {
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function startAudio() {
    var p = audio.play();
    if (p && p.catch) p.catch(function () { setPlayingUI(false); });
  }

  function playFragment(i) {
    var seg = segments[i];
    if (!seg) return;
    selectSegment(i);
    fragIndex = i;
    stopAt = seg.end;
    setScope('фрагмент ' + fmt(seg.start) + '–' + fmt(seg.end), true);
    labels.status.textContent = 'Играет реплика: ' + seg.speaker;
    try { audio.currentTime = seg.start; } catch (e) {}
    startAudio();
    setPlayingUI(true);
    updateActive(seg.start);
    runLoop();
  }

  function togglePlay() {
    if (audio.paused) {
      stopAt = null;
      fragIndex = null;
      setScope('весь разговор', false);
      labels.status.textContent = '';
      if ((audio.currentTime || 0) >= duration - 0.06) {
        try { audio.currentTime = 0; } catch (e) {}
      }
      startAudio();
      setPlayingUI(true);
      runLoop();
    } else {
      audio.pause();
    }
  }

  function onSegmentClick(i) {
    playFragment(i);
  }

  function onFactSourceClick(key) {
    var fact = facts.find(function (f) { return f.key === key; });
    if (!fact || typeof fact.source !== 'number' || !segments[fact.source]) return;
    selectFact(key);
    playFragment(fact.source);
  }

  audio.addEventListener('play', function () { setPlayingUI(true); runLoop(); });
  audio.addEventListener('pause', function () {
    setPlayingUI(false);
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    renderProgress();
  });
  audio.addEventListener('timeupdate', renderProgress);
  audio.addEventListener('loadedmetadata', function () {
    if (isFinite(audio.duration) && audio.duration > 0 && Math.abs(audio.duration - duration) > 0.2) {
      duration = audio.duration;
      labels.dur.textContent = fmt(duration);
      drawWave((audio.currentTime || 0) / duration);
    }
    renderProgress();
  });
  audio.addEventListener('ended', function () {
    stopAt = null;
    fragIndex = null;
    setPlayingUI(false);
    setScope('весь разговор', false);
    renderProgress();
  });

  playBtn.addEventListener('click', togglePlay);

  /* ---------- seek on wave ---------- */
  var dragging = false;
  function ratioFromEvent(e) {
    var r = wavewrap.getBoundingClientRect();
    return clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
  }
  function seekToRatio(ratio) {
    stopAt = null;
    fragIndex = null;
    if (!audio.paused) {
      setScope('весь разговор', false);
      labels.status.textContent = '';
    }
    var t = clamp(ratio * duration, 0, duration);
    try { audio.currentTime = t; } catch (e) {}
    renderProgress();
  }
  wavewrap.addEventListener('pointerdown', function (e) {
    dragging = true;
    try { wavewrap.setPointerCapture(e.pointerId); } catch (err) {}
    seekToRatio(ratioFromEvent(e));
    e.preventDefault();
  });
  wavewrap.addEventListener('pointermove', function (e) {
    if (dragging) seekToRatio(ratioFromEvent(e));
  });
  wavewrap.addEventListener('pointerup', function (e) {
    dragging = false;
    try { wavewrap.releasePointerCapture(e.pointerId); } catch (err) {}
  });
  wavewrap.addEventListener('pointercancel', function () { dragging = false; });
  wavewrap.addEventListener('keydown', function (e) {
    var t = audio.currentTime || 0;
    if (e.key === 'ArrowRight') { seekToRatio((t + 1) / duration); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { seekToRatio((t - 1) / duration); e.preventDefault(); }
    else if (e.key === 'Home') { seekToRatio(0); e.preventDefault(); }
    else if (e.key === 'End') { seekToRatio(1); e.preventDefault(); }
    else if (e.key === 'Enter') { togglePlay(); e.preventDefault(); }
  });

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      measureWave();
      renderProgress();
    }, 120);
  });

  /* ---------- export ---------- */
  function buildCardText() {
    var title = (cardTitleEl.textContent || 'Звонок').trim();
    var out = [];
    out.push('КАРТОЧКА ЗВОНКА — ' + title);
    out.push('Демо: синтезированная запись (' + fmt(duration) + '). Расшифровка: локально, Whisper.');
    out.push('');
    out.push('ФАКТЫ');
    facts.forEach(function (f) {
      out.push('• ' + (f.label || f.key) + ': ' + f.value);
      var seg = typeof f.source === 'number' ? segments[f.source] : null;
      if (seg) {
        out.push('  [' + fmt(seg.start) + '–' + fmt(seg.end) + ', ' + seg.speaker + '] «' + seg.text + '»');
      } else {
        out.push('  (в разговоре прямо не подтверждено)');
      }
    });
    out.push('');
    out.push('РАСШИФРОВКА');
    segments.forEach(function (s) {
      out.push('[' + fmt(s.start) + '–' + fmt(s.end) + '] ' + s.speaker + ': ' + s.text);
    });
    out.push('');
    out.push('Ссылка на расшифровку внутри карточки: источники у каждого факта ведут к репликам.');
    return out.join('\r\n') + '\r\n';
  }

  exportBtn.addEventListener('click', function () {
    var text = buildCardText();
    var blob = new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'zvonok-kartochka.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    labels.status.textContent = 'Карточка сохранена в .txt';
  });

  init();
  measureWave();
  renderProgress();
  window.addEventListener('load', function () { measureWave(); renderProgress(); });
})();
