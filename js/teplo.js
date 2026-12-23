(() => {
  'use strict';
  const doc = document;
  const scene = doc.querySelector('.wk-teplo');
  const media = scene ? scene.querySelector('.tp-media') : null;
  const heat = scene ? scene.querySelector('.tp-heat') : null;
  const ring = scene ? scene.querySelector('.tp-ring') : null;
  if (!scene || !media || !heat || !ring) return;

  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (reduced) return;

  const hoverNone = !!(window.matchMedia && matchMedia('(hover: none)').matches);

  // ring CSS anchor is 62% / 42%, the circle uses --tp-x / --tp-y
  const BASE_X = 0.62;
  const BASE_Y = 0.42;
  const cur = { x: BASE_X, y: BASE_Y };
  const target = { x: BASE_X, y: BASE_Y };
  let scale = 1;
  let rect = { left: 0, top: 0, width: 1, height: 1 };
  let visible = false;
  let introArmed = true;
  let introDone = false;
  let introT0 = 0;
  let mode = 'idle'; // idle | intro | mouse | drift
  let rafId = 0;
  let running = false;
  let lastT = 0;
  let driftT = 0;

  function measure() {
    const r = media.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      rect = { left: r.left, top: r.top, width: r.width, height: r.height };
    }
  }

  function paint() {
    scene.style.setProperty('--tp-x', (cur.x * 100).toFixed(3) + '%');
    scene.style.setProperty('--tp-y', (cur.y * 100).toFixed(3) + '%');
    scene.style.setProperty('--tp-s', scale.toFixed(4));
    const dx = (cur.x - BASE_X) * rect.width;
    const dy = (cur.y - BASE_Y) * rect.height;
    ring.style.transform = 'translate(calc(-50% + ' + dx.toFixed(2) + 'px), calc(-50% + ' + dy.toFixed(2) + 'px)) scale(' + scale.toFixed(4) + ')';
  }

  function wantLoop() {
    if (!visible || doc.hidden) return false;
    if (mode === 'intro' || mode === 'mouse') return true;
    if (mode === 'drift') return hoverNone;
    return false;
  }

  function kick() {
    if (running || !wantLoop()) return;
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
    if (wantLoop()) {
      rafId = requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  function startIntro() {
    if (introDone) return;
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
    if (e.pointerType !== 'mouse') return;
    introDone = true;
    if (mode === 'intro') scale = 1;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    target.x = Math.min(1, Math.max(0, x));
    target.y = Math.min(1, Math.max(0, y));
    mode = 'mouse';
    kick();
  }

  window.addEventListener('scroll', measure, { passive: true });
  window.addEventListener('resize', () => { measure(); paint(); }, { passive: true });
  media.addEventListener('pointerenter', measure, { passive: true });
  scene.addEventListener('pointermove', onMove, { passive: true });
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden && (mode === 'drift' || mode === 'intro' || mode === 'mouse')) kick(); });

  measure();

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
})();
