(() => {
  'use strict';
  const doc = document;
  const wrap = doc.querySelector('.wk-krug');
  const box = doc.querySelector('.wk-krug .wk-krug-media');
  const cv = doc.querySelector('.wk-krug .wk-krug-canvas');
  if (!wrap || !box || !cv) return;
  const mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const mqPortrait = window.matchMedia ? window.matchMedia('(max-aspect-ratio: 4/5)') : null;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (mqReduce && mqReduce.matches) return;
  if (conn && conn.saveData) return;
  let ctx = null;
  try { ctx = cv.getContext('2d', { alpha: false }); } catch (e) { ctx = null; }
  if (!ctx) return;

  // Desktop: the scene is pinned while the vase grows. Portrait keeps the plain layout.
  const PIN = !(mqPortrait && mqPortrait.matches);
  const STEP = PIN ? 2 : 3, LAST = 120 / STEP, COUNT = LAST + 1;
  const stage = wrap.querySelector('.pg-grid');
  wrap.classList.add('is-pin');
  const srcs = [];
  for (let i = 0; i < COUNT; i++) srcs.push('krug/frames/' + String(i * STEP).padStart(3, '0') + '.webp');
  const imgs = new Array(COUNT).fill(null);
  const ready = new Array(COUNT).fill(false);
  let loadedAny = false, loading = false, shown = false;
  let raf = 0, cur = -1, cw = 0, ch = 0, portrait = false;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function progressNow() {
    const vh = window.innerHeight || 1;
    const travel = stage ? wrap.offsetHeight - stage.offsetHeight : 0;
    if (travel > 1) {
      // starts just before the scene locks, ends a little before it lets go
      const from = vh * 0.2, to = travel * 0.9;
      return clamp01((from - wrap.getBoundingClientRect().top) / (from + to));
    }
    const span = vh * 0.85;
    return clamp01((span - wrap.getBoundingClientRect().top) / span);
  }
  function desiredIndex(p) { return Math.round(clamp01(p) * LAST); }
  function nearest(i) {
    if (ready[i]) return i;
    for (let d = 1; d < COUNT; d++) {
      if (i - d >= 0 && ready[i - d]) return i - d;
      if (i + d < COUNT && ready[i + d]) return i + d;
    }
    return -1;
  }
  function measure() {
    const r = box.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(1, Math.round(Math.max(1, r.width) * dpr));
    const H = Math.max(1, Math.round(Math.max(1, r.height) * dpr));
    portrait = !!(mqPortrait && mqPortrait.matches);
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    cw = W; ch = H;
  }
  function draw(p) {
    if (!loadedAny || !cw || !ch) return false;
    const want = desiredIndex(p);
    const idx = nearest(want);
    if (idx < 0) return false;
    const img = imgs[idx];
    if (!img) return false;
    const iw = img.naturalWidth || 1280, ih = img.naturalHeight || 720;
    const s = Math.max(cw / iw, ch / ih);
    const dw = iw * s, dh = ih * s;
    const fx = portrait ? 0.7 : 0.5;
    ctx.drawImage(img, (cw - dw) * fx, (ch - dh) * 0.5, dw, dh);
    if (!shown && ready[want]) { shown = true; box.classList.add('is-ready'); }
    return true;
  }
  function afterLoad() {
    const p = cur >= 0 ? cur : progressNow();
    if (shown && cur < 0) cur = p;
    draw(p);
    if (shown) kick();
  }
  function startLoad() {
    if (loading) return;
    loading = true;
    const base = desiredIndex(cur >= 0 ? cur : progressNow());
    const order = [];
    for (let i = 0; i < COUNT; i++) order.push(i);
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
          if (im.naturalWidth > 0) { imgs[i] = im; ready[i] = true; loadedAny = true; afterLoad(); }
          pump();
        };
        im.onerror = () => { inflight--; pump(); };
        im.src = srcs[i];
      }
    };
    pump();
  }
  function maybeLoad() {
    const vh = window.innerHeight || 1;
    const r = wrap.getBoundingClientRect();
    if (r.top < vh * 1.5 && r.bottom > -vh * 1.5) startLoad();
  }
  function frame() {
    raf = 0;
    const vh = window.innerHeight || 1;
    const r = wrap.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= vh) {
      cur = progressNow();
      draw(cur);
      return;
    }
    const t = progressNow();
    if (cur < 0) cur = t;
    cur += (t - cur) * 0.2;
    if (Math.abs(t - cur) < 0.004) cur = t;
    draw(cur);
    if (cur !== t) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function onResize() {
    measure();
    if (loadedAny) { cur = progressNow(); draw(cur); }
    maybeLoad();
  }
  function onScroll() {
    maybeLoad();
    if (loadedAny) kick();
  }
  measure();
  maybeLoad();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
})();
