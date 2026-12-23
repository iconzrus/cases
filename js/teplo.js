(() => {
  'use strict';
  const doc = document;
  const scene = doc.querySelector('.wk-teplo');
  const media = scene ? scene.querySelector('.tp-media') : null;
  const heat = scene ? scene.querySelector('.tp-heat') : null;
  const ring = scene ? scene.querySelector('.tp-ring') : null;
  const cross = scene ? scene.querySelector('.tp-cross') : null;
  const read = scene ? scene.querySelector('.tp-read') : null;
  const valEl = read ? read.querySelector('.tp-val') : null;
  const zoneEl = read ? read.querySelector('.tp-zone') : null;
  if (!scene || !media || !heat || !ring || !cross || !read || !valEl || !zoneEl) return;

  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const hoverNone = !!(window.matchMedia && matchMedia('(hover: none)').matches);

  // Формула и названия мест как в демо teplo/js/two.js (полный кадр 2560x1440).
  const IMG_W = 2560, IMG_H = 1440;
  const R = (x0, y0, x1, y1) => [x0 / IMG_W, y0 / IMG_H, x1 / IMG_W, y1 / IMG_H];
  const WINDOW_RECTS = [
    R(1524, 482, 1686, 708), R(1866, 380, 2042, 716), R(2524, 400, 2560, 590),
    R(1800, 794, 2046, 1136), R(2536, 800, 2560, 1110),
  ];
  const DOOR_RECT = R(1616, 828, 1724, 1088);
  const TAU_TEMP = 0.075;
  const DOM_STEP = 1000 / 12;

  // ring CSS anchor is 62% / 42%, the circle uses --tp-x / --tp-y
  const BASE_X = 0.62;
  const BASE_Y = 0.42;
  const cur = { x: BASE_X, y: BASE_Y };
  const target = { x: BASE_X, y: BASE_Y };
  let scale = 1;
  let rect = { left: 0, top: 0, width: 1, height: 1 };
  let view = { sw: 1, sh: 1, mx: 0, my: 0, mw: 1, mh: 1 };
  let posX = 0.6, posY = 0.5;
  let radPx = 120;
  let readW = 96, readH = 52;
  let uiRects = [];
  let visible = false;
  let introArmed = true;
  let introDone = false;
  let introT0 = 0;
  let mode = 'idle'; // idle | intro | mouse | drift
  let rafId = 0;
  let running = false;
  let lastT = 0;
  let driftT = 0;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // --- карты данных: один раз читаем пиксели в массив, дальше только массивы ---
  let maps = null; // { heat:{w,h,data}, depth:{w,h,data} }
  let loadStarted = false;
  let degReady = false;

  function loadMap(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;
          if (!w || !h) { resolve(null); return; }
          const c = doc.createElement('canvas');
          c.width = w; c.height = h;
          const g = c.getContext('2d', { willReadFrequently: true });
          if (!g) { resolve(null); return; }
          g.drawImage(img, 0, 0);
          const px = g.getImageData(0, 0, w, h).data;
          const data = new Uint8Array(w * h);
          for (let i = 0, j = 0; i < data.length; i++, j += 4) data[i] = px[j];
          resolve({ w, h, data });
        } catch (err) { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  function startLoad() {
    if (loadStarted) return;
    loadStarted = true;
    Promise.all([
      loadMap('teplo/card-heat.png'),
      loadMap('teplo/card-depth.png'),
    ]).then(([h, d]) => {
      if (!h || !d) return;
      maps = { heat: h, depth: d };
      degReady = true;
      snapToPoint();
      scene.classList.add('tp-deg-ready');
      if (!reduced) { lastT = performance.now(); if (visible) kick(); }
    });
  }

  if ('IntersectionObserver' in window) {
    const dio = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) { startLoad(); dio.disconnect(); return; }
      }
    }, { rootMargin: '400px' });
    dio.observe(scene);
  } else {
    startLoad();
  }

  // --- координаты: центр линзы на экране -> точка фотографии (object-fit: cover) ---
  function readObjPos() {
    let raw = '';
    try { raw = getComputedStyle(heat).objectPosition || ''; } catch (err) { raw = ''; }
    const p = raw.trim().split(/\s+/);
    const one = (s, def) => {
      if (!s) return def;
      const n = parseFloat(s);
      if (!isFinite(n)) return def;
      if (s.indexOf('%') >= 0) return clamp(n / 100, 0, 1);
      return def;
    };
    return { x: one(p[0], 0.6), y: one(p[1], 0.5) };
  }

  function refreshLayout() {
    const mr = media.getBoundingClientRect();
    const sr = scene.getBoundingClientRect();
    if (mr.width > 0 && mr.height > 0) {
      rect = { left: mr.left, top: mr.top, width: mr.width, height: mr.height };
    }
    if (sr.width > 0 && sr.height > 0 && mr.width > 0 && mr.height > 0) {
      view = { sw: sr.width, sh: sr.height, mx: mr.left - sr.left, my: mr.top - sr.top, mw: mr.width, mh: mr.height };
      const op = readObjPos();
      posX = op.x; posY = op.y;
      radPx = (ring.offsetWidth || 180) / 2;
      readW = read.offsetWidth || readW;
      readH = read.offsetHeight || readH;
      uiRects = [];
      const kids = scene.querySelectorAll('.tp-tag,.tp-copy h3,.tp-sub,.tp-text,.tp-btn');
      for (let i = 0; i < kids.length; i++) {
        const r = kids[i].getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        uiRects.push({ l: r.left - sr.left - 4, t: r.top - sr.top - 4, r: r.right - sr.left + 4, b: r.bottom - sr.top + 4 });
      }
    }
  }

  function measure() { refreshLayout(); }

  function lensToUv(x, y) {
    const iw = heat.naturalWidth || 1888;
    const ih = heat.naturalHeight || 1062;
    const bw = rect.width, bh = rect.height;
    const s = Math.max(bw / iw, bh / ih);
    const dw = iw * s, dh = ih * s;
    const ox = (bw - dw) * posX;
    const oy = (bh - dh) * posY;
    return {
      u: clamp((x * bw - ox) / dw, 0, 1),
      v: clamp((y * bh - oy) / dh, 0, 1),
    };
  }

  // --- выборка, температура, название места ---
  let tempDisp = null, tempTarget = 0, zoneNow = '', shownZone = '';
  let lastValText = '', lastZoneText = '';
  let lastDomWrite = 0;

  function sampleMap(map, u, v) {
    if (!map) return 0;
    const fx = clamp(u, 0, 1) * (map.w - 1);
    const fy = clamp(v, 0, 1) * (map.h - 1);
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const x1 = Math.min(x0 + 1, map.w - 1), y1 = Math.min(y0 + 1, map.h - 1);
    const ax = fx - x0, ay = fy - y0;
    const d = map.data, w = map.w;
    const i00 = y0 * w + x0, i10 = y0 * w + x1;
    const i01 = y1 * w + x0, i11 = y1 * w + x1;
    const top = d[i00] + (d[i10] - d[i00]) * ax;
    const bot = d[i01] + (d[i11] - d[i01]) * ax;
    return top + (bot - top) * ay;
  }

  function inRect(r, u, v) { return u >= r[0] && u <= r[2] && v >= r[1] && v <= r[3]; }

  function zoneOf(u, v, T, D) {
    for (let i = 0; i < WINDOW_RECTS.length; i++) if (inRect(WINDOW_RECTS[i], u, v)) return 'окно';
    if (inRect(DOOR_RECT, u, v)) return 'дверь';
    if (D > 0.62) return 'лес';
    if (T < -16.5) return 'снег';
    return 'стена';
  }

  function fmtTemp(v) {
    const s = Math.abs(v).toFixed(1).replace('.', ',');
    return (v < -0.05 && s !== '0,0' ? '\u2212' : '') + s + '°';
  }

  function sampleAt(x, y) {
    const uv = lensToUv(x, y);
    const rawT = sampleMap(maps.heat, uv.u, uv.v);
    const rawD = sampleMap(maps.depth, uv.u, uv.v);
    const T = (rawT / 255) * 50 - 25;
    const D = rawD / 255;
    return { T, D, zone: zoneOf(uv.u, uv.v, T, D) };
  }

  function writeReadout(now, force) {
    if (tempDisp === null) return;
    if (!force && now - lastDomWrite < DOM_STEP - 0.5) return;
    const vt = fmtTemp(tempDisp);
    const zt = shownZone || '';
    let changed = false;
    if (vt !== lastValText) { lastValText = vt; valEl.textContent = vt; changed = true; }
    if (zt && zt !== lastZoneText) { lastZoneText = zt; zoneEl.textContent = zt; changed = true; }
    if (changed) {
      lastDomWrite = now;
      const w = read.offsetWidth, h = read.offsetHeight;
      if (w) readW = w;
      if (h) readH = h;
    }
  }

  function domPending() {
    if (!maps || tempDisp === null) return false;
    return fmtTemp(tempDisp) !== lastValText || (!!shownZone && shownZone !== lastZoneText);
  }

  function tempBusy() {
    return tempDisp !== null && tempDisp !== tempTarget;
  }

  function updateSample(dt, now) {
    const s = sampleAt(cur.x, cur.y);
    tempTarget = s.T;
    zoneNow = s.zone;
    if (tempDisp === null || reduced) tempDisp = tempTarget;
    else {
      tempDisp += (tempTarget - tempDisp) * (1 - Math.exp(-dt / TAU_TEMP));
      if (Math.abs(tempTarget - tempDisp) < 0.02) tempDisp = tempTarget;
    }
    if (!shownZone || reduced || Math.abs(tempDisp - tempTarget) < 0.9) shownZone = zoneNow;
    writeReadout(now, false);
  }

  function snapToPoint() {
    if (!maps) return;
    const s = sampleAt(cur.x, cur.y);
    tempTarget = s.T;
    tempDisp = s.T;
    zoneNow = s.zone;
    shownZone = s.zone;
    writeReadout(performance.now(), true);
    if (degReady) {
      const c = lensCenter();
      placeReadout(c.x, c.y);
    }
  }

  // --- плашка: снизу у левого края линзы, у края/текста переезжает на другую сторону ---
  let lastReadT = '';
  let lastCrossT = '';
  let lastCrossOp = -1;

  function lensCenter() {
    return { x: view.mx + cur.x * rect.width, y: view.my + cur.y * rect.height };
  }

  function placeReadout(cx, cy) {
    const r = radPx;
    const cands = [
      [cx - r + 8, cy + r + 6],
      [cx + r - readW - 8, cy + r + 6],
      [cx - r + 8, cy - r - 6 - readH],
      [cx + r - readW - 8, cy - r - 6 - readH],
    ];
    const minX = view.mx + 8, minY = view.my + 8;
    const maxX = Math.max(minX, view.mx + view.mw - 8 - readW);
    const maxY = Math.max(minY, view.my + view.mh - 8 - readH);
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < cands.length; i++) {
      let x = cands[i][0], y = cands[i][1];
      const inside = x >= minX && x <= maxX && y >= minY && y <= maxY;
      if (!inside) { x = clamp(x, minX, maxX); y = clamp(y, minY, maxY); }
      let score = inside ? 0 : -1000;
      for (let j = 0; j < uiRects.length; j++) {
        const u = uiRects[j];
        const ox = Math.min(x + readW, u.r) - Math.max(x, u.l);
        const oy = Math.min(y + readH, u.b) - Math.max(y, u.t);
        if (ox > 0 && oy > 0) score -= 100000 + ox * oy;
      }
      const nx = Math.max(x, Math.min(cx, x + readW));
      const ny = Math.max(y, Math.min(cy, y + readH));
      const d = Math.hypot(nx - cx, ny - cy);
      if (d < r + 4) score -= 500 + (r + 4 - d);
      score -= i * 2;
      if (score > bestScore) { bestScore = score; best = [x, y]; }
    }
    if (!best) best = [minX, minY];
    const tr = 'translate3d(' + best[0].toFixed(1) + 'px, ' + best[1].toFixed(1) + 'px, 0)';
    if (tr !== lastReadT) { lastReadT = tr; read.style.transform = tr; }
  }

  function paint() {
    scene.style.setProperty('--tp-x', (cur.x * 100).toFixed(3) + '%');
    scene.style.setProperty('--tp-y', (cur.y * 100).toFixed(3) + '%');
    scene.style.setProperty('--tp-s', scale.toFixed(4));
    const dx = (cur.x - BASE_X) * rect.width;
    const dy = (cur.y - BASE_Y) * rect.height;
    ring.style.transform = 'translate(calc(-50% + ' + dx.toFixed(2) + 'px), calc(-50% + ' + dy.toFixed(2) + 'px)) scale(' + scale.toFixed(4) + ')';
    const c = lensCenter();
    const ct = 'translate3d(' + c.x.toFixed(2) + 'px, ' + c.y.toFixed(2) + 'px, 0) translate(-50%, -50%)';
    if (ct !== lastCrossT) { lastCrossT = ct; cross.style.transform = ct; }
    const op = Math.round(clamp(scale, 0, 1) * 40) / 40;
    if (op !== lastCrossOp) { lastCrossOp = op; cross.style.opacity = String(op); }
    if (maps && degReady) placeReadout(c.x, c.y);
  }

  // --- цикл линзы (как раньше), число обновляется в том же кадре ---
  function wantLoop() {
    if (reduced || !visible || doc.hidden) return false;
    if (mode === 'intro' || mode === 'mouse') return true;
    if (mode === 'drift') return hoverNone;
    return false;
  }

  function kick() {
    if (reduced || running || !wantLoop()) return;
    running = true;
    lastT = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function finishIntro() {
    scale = 1;
    cur.x = 0.66;
    cur.y = BASE_Y;
    introDone = true;
    mode = hoverNone ? 'drift' : 'idle';
    driftT = 0;
  }

  function frame(now) {
    rafId = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;

    if (mode === 'intro') {
      const el = now - introT0;
      const tr = Math.min(1, el / 700);
      const tx = Math.min(1, el / 1800);
      scale = 1 - Math.pow(1 - tr, 3);
      cur.x = 0.48 + (0.66 - 0.48) * (1 - Math.pow(1 - tx, 3));
      cur.y = BASE_Y;
      if (tx >= 1) finishIntro();
    } else if (mode === 'mouse') {
      const k = 1 - Math.exp(-dt / 0.09);
      cur.x += (target.x - cur.x) * k;
      cur.y += (target.y - cur.y) * k;
      const dpx = Math.hypot((target.x - cur.x) * rect.width, (target.y - cur.y) * rect.height);
      if (dpx < 0.4) {
        cur.x = target.x;
        cur.y = target.y;
        mode = 'idle';
      }
    } else if (mode === 'drift') {
      driftT += dt;
      const w = (Math.PI * 2) / 9;
      cur.x = 0.67 + 0.11 * Math.sin(w * driftT);
      cur.y = 0.49 + 0.12 * Math.sin(w * driftT - 1);
    }
    paint();
    if (maps && !reduced) {
      updateSample(dt, now);
      const c = lensCenter();
      placeReadout(c.x, c.y);
    }
    if (wantLoop() || (maps && !reduced && (tempBusy() || domPending()))) {
      rafId = requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  function startIntro() {
    if (reduced || introDone) return;
    introDone = true;
    introT0 = performance.now();
    mode = 'intro';
    cur.x = 0.48;
    cur.y = BASE_Y;
    scale = 0;
    paint();
    kick();
  }

  function onMove(e) {
    if (reduced || e.pointerType !== 'mouse') return;
    introDone = true;
    if (mode === 'intro') scale = 1;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    target.x = Math.min(1, Math.max(0, x));
    target.y = Math.min(1, Math.max(0, y));
    mode = 'mouse';
    kick();
  }

  function onResize() {
    refreshLayout();
    if (maps) snapToPoint();
    paint();
  }

  window.addEventListener('resize', onResize, { passive: true });
  if (doc.fonts && doc.fonts.ready) {
    doc.fonts.ready.then(() => {
      refreshLayout();
      paint();
      if (maps) { const c = lensCenter(); placeReadout(c.x, c.y); }
    });
  }

  if (!reduced) {
    window.addEventListener('scroll', measure, { passive: true });
    media.addEventListener('pointerenter', measure, { passive: true });
    scene.addEventListener('pointermove', onMove, { passive: true });
    doc.addEventListener('visibilitychange', () => { if (!doc.hidden && (mode === 'drift' || mode === 'intro' || mode === 'mouse')) kick(); });

    measure();
    paint();

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        for (const en of entries) {
          visible = en.isIntersecting && en.intersectionRatio > 0;
          if (en.intersectionRatio >= 0.45 && introArmed) {
            introArmed = false;
            startIntro();
          }
          if (visible && (mode === 'drift' || mode === 'intro' || mode === 'mouse')) kick();
        }
      }, { threshold: [0, 0.45] });
      io.observe(scene);
    } else {
      visible = true;
      introArmed = false;
      startIntro();
    }
  } else {
    // prefers-reduced-motion: линза стоит, число статично и посчитано для этой точки.
    measure();
    paint();
  }
})();
