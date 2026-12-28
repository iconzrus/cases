(() => {
  'use strict';
  const doc = document;
  const root = doc.documentElement;
  root.classList.add('js');

  const reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(reduceMq && reduceMq.matches);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rafList = [];
  let ticking = false;
  function schedule() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const vh = window.innerHeight || doc.documentElement.clientHeight;
      for (let i = 0; i < rafList.length; i++) {
        try { rafList[i](vh); } catch (e) {}
      }
    });
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });

  /* Reveal on scroll */
  (function reveal() {
    const items = Array.prototype.slice.call(doc.querySelectorAll('[data-reveal]'));
    if (!items.length) return;
    if (reduced() || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach((el) => io.observe(el));
  })();

  /* Product spreads: browser mockup straightens while the spread settles */
  (function spreads() {
    const list = Array.prototype.slice.call(doc.querySelectorAll('[data-spread]'));
    if (!list.length) return;
    let enabled = !reduced() && window.matchMedia && window.matchMedia('(min-width: 821px)').matches;
    function apply() {
      if (!enabled) return;
      const vh = window.innerHeight || 800;
      list.forEach((el) => {
        const mock = el.querySelector('[data-mock]');
        if (!mock) return;
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const p = clamp((vh - r.top) / (vh * 0.85), 0, 1);
        const e = p * p * (3 - 2 * p);
        mock.style.setProperty('--tilt', (-14 + 11 * e).toFixed(2) + 'deg');
        mock.style.setProperty('--tiltx', (6 - 4.4 * e).toFixed(2) + 'deg');
        mock.style.setProperty('--tiltz', (1.2 - 1.2 * e).toFixed(2) + 'deg');
      });
    }
    function reset() {
      list.forEach((el) => {
        const mock = el.querySelector('[data-mock]');
        if (!mock) return;
        mock.style.removeProperty('--tilt');
        mock.style.removeProperty('--tiltx');
        mock.style.removeProperty('--tiltz');
      });
    }
    if (reduceMq && reduceMq.addEventListener) {
      reduceMq.addEventListener('change', () => {
        enabled = !reduced() && window.matchMedia('(min-width: 821px)').matches;
        if (!enabled) reset(); else schedule();
      });
    }
    window.addEventListener('resize', () => {
      enabled = !reduced() && window.matchMedia('(min-width: 821px)').matches;
      if (!enabled) reset();
    }, { passive: true });
    rafList.push(apply);
    apply();
  })();
  /* Gloss: wipe follows pointer; range controls touch and keyboard */
  (function wipe() {
    const media = doc.querySelector('[data-wipe]');
    if (!media) return;
    const work = media.closest('.work') || doc;
    const input = work.querySelector('[data-wipe-range]');
    const set = (pct) => {
      const p = clamp(pct, 0, 100);
      media.style.setProperty('--pos', p.toFixed(1) + '%');
      if (input) input.value = String(Math.round(p));
    };
    if (input) {
      set(parseFloat(input.value) || 52);
      input.addEventListener('input', () => set(parseFloat(input.value) || 0));
    } else {
      set(52);
    }
    media.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = media.getBoundingClientRect();
      if (!r.width) return;
      set(((e.clientX - r.left) / r.width) * 100);
    }, { passive: true });
  })();

  /* Teplo: thermal spotlight follows pointer; range moves it on touch/keyboard;
     live °C readout sampled from teplo/card-heat.png through object-fit: cover */
  (function thermo() {
    const media = doc.querySelector('[data-thermo]');
    if (!media) return;
    const work = media.closest('.work') || doc;
    const input = work.querySelector('[data-thermo-range]');
    const heatImg = media.querySelector('.thermo-heat');
    const ring = media.querySelector('.thermo-ring');
    const tag = media.querySelector('.thermo-tag');
    const MAP_URL = 'teplo/card-heat.png';
    const T_MIN = -25, T_MAX = 25, T_SPAN = T_MAX - T_MIN;
    const TAU_TEMP = 0.075;

    const read = doc.createElement('span');
    read.className = 'thermo-read';
    read.setAttribute('aria-hidden', 'true');
    const valEl = doc.createElement('span');
    valEl.className = 'thermo-val';
    valEl.textContent = '—°';
    const scaleEl = doc.createElement('span');
    scaleEl.className = 'thermo-scale';
    const markEl = doc.createElement('i');
    scaleEl.appendChild(markEl);
    read.appendChild(valEl);
    read.appendChild(scaleEl);
    media.appendChild(read);

    let x = 62, y = 44;
    let map = null, mapStarted = false;
    let tempTarget = null, tempDisp = null;
    let rafId = 0, lastT = 0, lastWrite = 0, lastText = '', lastTr = '';

    const limits = () => ({
      min: input ? (parseFloat(input.min) || 0) : 0,
      max: input ? (parseFloat(input.max) || 100) : 100,
    });
    function applyLens() {
      media.style.setProperty('--mx', x.toFixed(2) + '%');
      media.style.setProperty('--my', y.toFixed(2) + '%');
    }
    function syncInput() {
      if (!input) return;
      const b = limits();
      input.value = String(Math.round(clamp(x, b.min, b.max)));
    }
    function fmtTemp(v) {
      const s = Math.abs(v).toFixed(1).replace('.', ',');
      return (v < -0.05 && s !== '0,0' ? '\u2212' : '') + s + '°C';
    }
    function readObjPos() {
      if (!heatImg) return { x: 0.5, y: 0.5 };
      let raw = '';
      try { raw = getComputedStyle(heatImg).objectPosition || ''; } catch (e) { raw = ''; }
      const p = raw.trim().split(/\s+/);
      const one = (s, def) => {
        if (!s) return def;
        const n = parseFloat(s);
        if (!isFinite(n)) return def;
        return s.indexOf('%') >= 0 ? clamp(n / 100, 0, 1) : def;
      };
      return { x: one(p[0], 0.5), y: one(p[1], 0.5) };
    }
    function sampleMap(m, u, v) {
      const fx = clamp(u, 0, 1) * (m.w - 1);
      const fy = clamp(v, 0, 1) * (m.h - 1);
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const x1 = Math.min(x0 + 1, m.w - 1), y1 = Math.min(y0 + 1, m.h - 1);
      const ax = fx - x0, ay = fy - y0;
      const d = m.data, w = m.w;
      const i00 = y0 * w + x0, i10 = y0 * w + x1;
      const i01 = y1 * w + x0, i11 = y1 * w + x1;
      const top = d[i00] + (d[i10] - d[i00]) * ax;
      const bot = d[i01] + (d[i11] - d[i01]) * ax;
      return top + (bot - top) * ay;
    }
    function tempAt(xp, yp) {
      if (!map) return null;
      const r = media.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      const s = Math.max(r.width / map.w, r.height / map.h);
      const dw = map.w * s, dh = map.h * s;
      const pos = readObjPos();
      const ox = (r.width - dw) * pos.x;
      const oy = (r.height - dh) * pos.y;
      const px = (xp / 100) * r.width;
      const py = (yp / 100) * r.height;
      const u = clamp((px - ox) / dw, 0, 1);
      const v = clamp((py - oy) / dh, 0, 1);
      return (sampleMap(map, u, v) / 255) * T_SPAN + T_MIN;
    }
    function placeReadout() {
      const r = media.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const rw = read.offsetWidth || 96;
      const rh = read.offsetHeight || 44;
      const cx = (x / 100) * r.width;
      const cy = (y / 100) * r.height;
      const rad = ring && ring.offsetWidth ? ring.offsetWidth / 2 : 90;
      const gap = 8;
      let tagRect = null;
      if (tag) {
        const tr = tag.getBoundingClientRect();
        tagRect = { l: tr.left - r.left, t: tr.top - r.top, r: tr.right - r.left, b: tr.bottom - r.top };
      }
      const cands = [
        [cx - rad + 4, cy + rad + gap],
        [cx + rad - rw - 4, cy + rad + gap],
        [cx - rad + 4, cy - rad - gap - rh],
        [cx + rad - rw - 4, cy - rad - gap - rh],
      ];
      const minX = gap, minY = gap;
      const maxX = Math.max(minX, r.width - gap - rw);
      const maxY = Math.max(minY, r.height - gap - rh);
      let best = null, bestScore = -Infinity;
      for (let i = 0; i < cands.length; i++) {
        let px = cands[i][0], py = cands[i][1];
        const inside = px >= minX && px <= maxX && py >= minY && py <= maxY;
        if (!inside) { px = clamp(px, minX, maxX); py = clamp(py, minY, maxY); }
        let score = inside ? 0 : -1000;
        const nx = Math.max(px, Math.min(cx, px + rw));
        const ny = Math.max(py, Math.min(cy, py + rh));
        const d = Math.hypot(nx - cx, ny - cy);
        if (d < rad + 6) score -= 400 + (rad + 6 - d);
        if (tagRect) {
          const ox = Math.min(px + rw, tagRect.r) - Math.max(px, tagRect.l);
          const oy = Math.min(py + rh, tagRect.b) - Math.max(py, tagRect.t);
          if (ox > 0 && oy > 0) score -= 500 + ox * oy;
        }
        score -= i * 2;
        if (score > bestScore) { bestScore = score; best = [px, py]; }
      }
      if (!best) best = [minX, minY];
      const tr = 'translate3d(' + best[0].toFixed(1) + 'px,' + best[1].toFixed(1) + 'px,0)';
      if (tr !== lastTr) { lastTr = tr; read.style.transform = tr; }
    }
    function paintReadout(now, force) {
      if (tempDisp === null) return;
      const p = clamp((tempDisp - T_MIN) / T_SPAN, 0, 1);
      markEl.style.setProperty('--t', (p * 100).toFixed(1) + '%');
      if (!force && now - lastWrite < 66) return;
      const text = fmtTemp(tempDisp);
      if (text !== lastText) {
        lastText = text;
        valEl.textContent = text;
        if (input) input.setAttribute('aria-valuetext', Math.round(x) + '%, ' + text);
      }
      lastWrite = now;
    }
    function drawReadout(now, force) {
      paintReadout(now, force);
      placeReadout();
    }
    function frame(now) {
      rafId = 0;
      if (tempDisp === null || tempTarget === null) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      tempDisp += (tempTarget - tempDisp) * (1 - Math.exp(-dt / TAU_TEMP));
      if (Math.abs(tempTarget - tempDisp) < 0.02) tempDisp = tempTarget;
      if (tempDisp === tempTarget) drawReadout(now, true);
      else drawReadout(now, false);
      if (tempDisp !== tempTarget) rafId = requestAnimationFrame(frame);
    }
    function kick() {
      if (reduced() || rafId || tempDisp === null || tempTarget === null || tempDisp === tempTarget) return;
      lastT = performance.now();
      rafId = requestAnimationFrame(frame);
    }
    function setTarget(now, force) {
      if (!map) { drawReadout(now, true); return; }
      const t = tempAt(x, y);
      if (t === null) return;
      tempTarget = t;
      if (tempDisp === null || reduced()) {
        tempDisp = tempTarget;
        drawReadout(now, true);
        return;
      }
      if (force) drawReadout(now, true);
      kick();
    }
    function setPos(nx, ny) {
      x = clamp(nx, 0, 100);
      y = clamp(ny, 0, 100);
      applyLens();
      syncInput();
      if (map) setTarget(performance.now(), true);
      else placeReadout();
    }
    function loadMap() {
      if (mapStarted) return;
      mapStarted = true;
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        try {
          const w = im.naturalWidth || im.width;
          const h = im.naturalHeight || im.height;
          if (!w || !h) return;
          const c = doc.createElement('canvas');
          c.width = w; c.height = h;
          const g = c.getContext('2d', { willReadFrequently: true });
          if (!g) return;
          g.drawImage(im, 0, 0);
          const px = g.getImageData(0, 0, w, h).data;
          const data = new Uint8Array(w * h);
          for (let i = 0, j = 0; i < data.length; i++, j += 4) data[i] = px[j];
          map = { w, h, data };
          media.classList.add('has-read');
          placeReadout();
          setTarget(performance.now(), true);
        } catch (e) {}
      };
      im.src = MAP_URL;
    }

    if (input) {
      x = clamp(parseFloat(input.value) || 62, 0, 100);
      input.addEventListener('input', () => setPos(parseFloat(input.value) || 0, y));
    }
    applyLens();
    placeReadout();
    let touchStart = null, dragged = false;
    media.addEventListener('pointerdown', (e) => {
      dragged = false;
      touchStart = e.pointerType === 'touch' ? e.clientX : null;
    });
    media.addEventListener('click', (e) => {
      if (dragged && e.detail) e.preventDefault();
      dragged = false;
    });
    media.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        if (touchStart == null || (!dragged && Math.abs(e.clientX - touchStart) < 6)) return;
        dragged = true;
      }
      const r = media.getBoundingClientRect();
      if (!r.width || !r.height) return;
      setPos(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
    }, { passive: true });
    window.addEventListener('resize', () => {
      placeReadout();
      if (map) setTarget(performance.now(), true);
    }, { passive: true });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        for (let i = 0; i < entries.length; i++) {
          if (!entries[i].isIntersecting) continue;
          io.disconnect();
          loadMap();
          return;
        }
      }, { rootMargin: '400px 0px' });
      io.observe(media);
    } else {
      loadMap();
    }
  })();

  /* Krug: all 121 frames (krug/frames/000..120.webp) scrubbed by scroll on a canvas.
     Lazy start near viewport, nearest-ready fallback so loading never flashes,
     smoothed progress for smooth scrubbing, static representative frame for reduced motion. */
  (function krug() {
    const el = doc.querySelector('[data-krug]');
    if (!el) return;
    const img = el.querySelector('.krug-img');
    if (!img) return;
    const FRAME_COUNT = 121;
    const srcs = [];
    for (let i = 0; i < FRAME_COUNT; i++) {
      srcs.push('krug/frames/' + ('00' + i).slice(-3) + '.webp');
    }

    if (reduced()) {
      img.setAttribute('src', srcs[Math.round((FRAME_COUNT - 1) * 0.5)]);
      return;
    }

    const canvas = doc.createElement('canvas');
    canvas.className = 'krug-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    el.appendChild(canvas);
    let ctx = null;
    try { ctx = canvas.getContext('2d', { alpha: false }); } catch (e) { ctx = null; }
    if (!ctx) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return;
    }

    const imgs = new Array(FRAME_COUNT).fill(null);
    const ready = new Uint8Array(FRAME_COUNT);
    let loadedAny = false, loading = false, live = false, started = false;
    let cw = 0, ch = 0, fx = 0.5, fy = 0.5;
    let cur = -1, raf = 0, lastPaint = -1, lastTick = 0;

    function readPos() {
      let raw = '';
      try { raw = getComputedStyle(img).objectPosition || ''; } catch (e) { raw = ''; }
      const p = raw.trim().split(/\s+/);
      const one = (s, def) => {
        if (!s) return def;
        const n = parseFloat(s);
        if (!isFinite(n)) return def;
        return s.indexOf('%') >= 0 ? clamp(n / 100, 0, 1) : def;
      };
      return { x: one(p[0], 0.5), y: one(p[1], 0.5) };
    }
    function progressNow() {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      return clamp((vh - r.top) / (vh + r.height), 0, 1);
    }
    function desired(p) { return Math.round(clamp(p, 0, 1) * (FRAME_COUNT - 1)); }
    function nearest(i) {
      if (i >= 0 && i < FRAME_COUNT && ready[i]) return i;
      for (let d = 1; d < FRAME_COUNT; d++) {
        if (i - d >= 0 && ready[i - d]) return i - d;
        if (i + d < FRAME_COUNT && ready[i + d]) return i + d;
      }
      return -1;
    }
    function measure() {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(Math.max(1, r.width) * dpr));
      const h = Math.max(1, Math.round(Math.max(1, r.height) * dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      lastPaint = -1;
      cw = w; ch = h;
      const pos = readPos();
      fx = pos.x; fy = pos.y;
    }
    function draw(p) {
      if (!loadedAny || !cw || !ch) return false;
      const idx = nearest(desired(p));
      if (idx < 0) return false;
      if (lastPaint === idx) return true;
      const im = imgs[idx];
      if (!im) return false;
      const iw = im.naturalWidth || 1280, ih = im.naturalHeight || 720;
      const s = Math.max(cw / iw, ch / ih);
      const dw = iw * s, dh = ih * s;
      ctx.drawImage(im, (cw - dw) * fx, (ch - dh) * fy, dw, dh);
      lastPaint = idx;
      if (!live) {
        live = true;
        el.classList.add('is-live');
      }
      return true;
    }
    function afterLoad() {
      kick();
    }
    function startLoad() {
      if (loading) return;
      loading = true;
      const base = desired(cur >= 0 ? cur : progressNow());
      const order = [];
      for (let i = 0; i < FRAME_COUNT; i++) order.push(i);
      order.sort((a, b) => Math.abs(a - base) - Math.abs(b - base));
      let next = 0, inflight = 0;
      const pump = () => {
        while (inflight < 6 && next < order.length) {
          const i = order[next++];
          inflight++;
          const im = new Image();
          im.decoding = 'async';
          im.onload = () => {
            inflight--;
            if (im.naturalWidth > 0) {
              imgs[i] = im;
              ready[i] = 1;
              loadedAny = true;
              afterLoad();
            }
            pump();
          };
          im.onerror = () => { inflight--; pump(); };
          im.src = srcs[i];
        }
      };
      pump();
    }
    function tick(time) {
      raf = 0;
      if (!loadedAny) return;
      const dt = Math.min(32, Math.max(1, time - lastTick));
      lastTick = time;
      const t = progressNow();
      if (cur < 0) cur = t;
      const step = (t - cur) * (1 - Math.exp(-dt / 69));
      cur = (t === 0 || t === 1) && Math.abs(t - cur) > .25
        ? t : cur + clamp(step, -2 / 120, 2 / 120);
      if (Math.abs(t - cur) < 0.004) cur = t;
      draw(cur);
      if (cur !== t) raf = requestAnimationFrame(tick);
    }
    function kick() {
      if (!started || !loadedAny || raf) return;
      raf = requestAnimationFrame(tick);
    }
    function begin() {
      if (started) return;
      started = true;
      measure();
      startLoad();
      kick();
    }
    function update() {
      if (!started || !loadedAny) return;
      kick();
    }

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        for (let i = 0; i < entries.length; i++) {
          if (!entries[i].isIntersecting) continue;
          io.disconnect();
          begin();
          return;
        }
      }, { rootMargin: '60% 0px' });
      io.observe(el);
    } else {
      begin();
    }
    rafList.push(update);
    window.addEventListener('resize', () => {
      if (!started) return;
      measure();
      if (loadedAny && cur >= 0) draw(cur);
    }, { passive: true });
  })();
  /* Film loop: muted inline playback only while in view */
  (function film() {
    const videos = Array.prototype.slice.call(doc.querySelectorAll('[data-inview-video]'));
    if (!videos.length) return;
    const state = new Map();
    function play(v) {
      if (reduced() || doc.hidden) return;
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
    }
    function pause(v) {
      if (!v.paused) v.pause();
    }
    videos.forEach((v) => {
      state.set(v, false);
      v.addEventListener('click', () => {
        if (v.paused) play(v); else pause(v);
      });
      if (reduced()) return;
      if (!('IntersectionObserver' in window)) return;
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          const on = en.isIntersecting && en.intersectionRatio >= 0.35;
          state.set(v, on);
          if (on) play(v); else pause(v);
        });
      }, { threshold: [0, 0.35, 0.6] });
      io.observe(v);
    });
    doc.addEventListener('visibilitychange', () => {
      videos.forEach((v) => {
        if (doc.hidden) pause(v);
        else if (state.get(v)) play(v);
      });
    });
    window.__storyFilm = { pauseAll: () => videos.forEach(pause) };
  })();

  /* Video dialog (sound on) */
  (function dialog() {
    const dlg = doc.getElementById('dlg');
    if (!dlg) return;
    const video = dlg.querySelector('.dlg-video');
    const triggers = Array.prototype.slice.call(doc.querySelectorAll('[data-dlg-video]'));
    if (!triggers.length || !video) return;
    function stop() {
      try { video.pause(); } catch (e) {}
      video.removeAttribute('src');
      try { video.load(); } catch (e) {}
    }
    function close() {
      if (!dlg.open) return;
      try { dlg.close(); } catch (e) { dlg.removeAttribute('open'); }
    }
    triggers.forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.getAttribute('data-dlg-video');
        if (!src) return;
        dlg.querySelector('.dlg-title').textContent = btn.dataset.project || 'Мафия · интро для игры';
        if (window.__storyFilm) window.__storyFilm.pauseAll();
        video.setAttribute('src', src);
        try { video.load(); } catch (e) {}
        if (typeof dlg.showModal === 'function') {
          if (!dlg.open) dlg.showModal();
        } else {
          dlg.setAttribute('open', '');
        }
        const p = video.play();
        if (p && p.catch) p.catch(() => {});
      });
    });
    dlg.querySelectorAll('[data-dlg-close]').forEach((b) => b.addEventListener('click', close));
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dlg.addEventListener('close', stop);
    return close;
  })();

})();
