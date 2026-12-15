(() => {
  'use strict';
  const doc = document;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------- full-version dialog ----------
  const dlg = doc.getElementById('dlg');
  const dv = dlg ? dlg.querySelector('.dlg-video') : null;
  const dlgClose = dlg ? dlg.querySelector('.dlg-close') : null;
  let opener = null;
  function openFull(src, from) {
    if (!dlg || !dv || !src) return;
    opener = from || doc.activeElement;
    dv.src = src;
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); }
    else dlg.setAttribute('open', '');
    const pr = dv.play();
    if (pr && pr.catch) pr.catch(() => {});
  }
  function closeFull() {
    if (!dlg) return;
    if (dlg.open) { if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open'); }
  }
  function resetDlg() {
    if (!dv) return;
    try { dv.pause(); } catch (e) {}
    dv.removeAttribute('src');
    try { dv.load(); } catch (e) {}
    if (opener && opener.focus) opener.focus();
    opener = null;
  }
  if (dlg && dv) {
    doc.addEventListener('click', (e) => {
      const t = e.target && e.target.closest ? e.target.closest('[data-full]') : null;
      if (t) { e.preventDefault(); openFull(t.getAttribute('data-full'), t); }
    });
    if (dlgClose) dlgClose.addEventListener('click', closeFull);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeFull(); });
    dlg.addEventListener('close', resetDlg);
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeFull(); });
  }

  if (reduced) return;

  // ---------- works gesture + check beam + loops ----------
  const frames = Array.from(doc.querySelectorAll('.m-frame'));
  const scales = Array.from(doc.querySelectorAll('.m-scale'));
  const items = frames.map((el) => ({ el, inner: el.querySelector('img, video'), clip: true, cur: -1 }))
    .concat(scales.map((el) => ({ el, inner: el.querySelector('video'), clip: false, cur: -1 })));
  const check = doc.getElementById('check');
  const beam = check ? check.querySelector('.check-beam') : null;
  const table = check ? check.querySelector('.check-t') : null;
  const tbody = table ? table.querySelector('tbody') : null;
  const rows = tbody ? Array.from(tbody.rows) : [];
  const checkR = check ? check.querySelector('.check-r') : null;
  if (check && beam && table && tbody) check.classList.add('chk-anim');
  const isPortrait = () => window.matchMedia('(max-aspect-ratio: 4/5)').matches;

  let rafId = 0, running = false, lastT = 0, vh = window.innerHeight || 1;
  let chkCur = 0, chkInit = false;
  const near = (r) => r.bottom > -vh * .25 && r.top < vh * 1.25;

  function frame(now) {
    rafId = 0;
    if (doc.hidden) { running = false; return; }
    const dt = Math.min(.1, Math.max(.001, (now - lastT) / 1000));
    lastT = now; vh = window.innerHeight || 1;
    const k = 1 - Math.exp(-dt * 9);
    let active = false;

    for (const it of items) {
      const r = it.el.getBoundingClientRect();
      if (!near(r)) continue;
      active = true;
      const t = clamp((vh - r.top) / (vh * .5 + r.height * .5), 0, 1);
      if (it.cur < 0) it.cur = t; else it.cur += (t - it.cur) * k;
      const e = it.cur;
      if (it.inner) it.inner.style.transform = 'scale(' + (1.10 - .10 * e).toFixed(4) + ')';
      if (it.clip) it.el.style.clipPath = 'inset(' + ((1 - e) * 5).toFixed(3) + '% ' + ((1 - e) * 6).toFixed(3) + '%)';
    }

    if (check && beam && table && tbody && checkR) {
      const cr = check.getBoundingClientRect();
      if (near(cr)) {
        active = true;
        const tr = table.getBoundingClientRect();
        let tp;
        if (isPortrait()) {
          tp = clamp((vh * .75 - tr.top) / (tr.height + vh * .2), 0, 1);
        } else {
          const q = clamp(-cr.top / Math.max(1, cr.height - vh), 0, 1);
          tp = clamp((q - .06) / .82, 0, 1);
        }
        if (!chkInit) { chkInit = true; chkCur = tp; } else chkCur += (tp - chkCur) * k;
        const p = chkCur;
        const rr = checkR.getBoundingClientRect();
        const tb = tbody.getBoundingClientRect();
        const bh = beam.offsetHeight || 90;
        const cy = tb.top + p * tb.height;
        beam.style.top = (cy - rr.top - bh / 2).toFixed(2) + 'px';
        beam.style.opacity = (p <= .001 || p >= .999) ? '0' : '1';
        for (const row of rows) {
          const rrow = row.getBoundingClientRect();
          row.classList.toggle('done', (rrow.top + rrow.height / 2) <= cy);
        }
      }
    }
    if (active) rafId = requestAnimationFrame(frame); else running = false;
  }

  function ensure() {
    if (running || doc.hidden) return;
    running = true; lastT = performance.now();
    rafId = requestAnimationFrame(frame);
  }
  window.addEventListener('scroll', ensure, { passive: true });
  window.addEventListener('resize', ensure, { passive: true });
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) ensure(); });

  // loop videos play only while visible
  const loops = Array.from(doc.querySelectorAll('video[poster][loop]'));
  for (const v of loops) {
    v.muted = true; v.loop = true;
    try { v.pause(); } catch (e) {}
  }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        const v = e.target;
        if (e.isIntersecting) {
          const pr = v.play();
          if (pr && pr.catch) pr.catch(() => {});
        } else { try { v.pause(); } catch (er) {} }
      }
    }, { threshold: .25 });
    for (const v of loops) io.observe(v);
  }

  // initial state for items below the fold (script-set only)
  vh = window.innerHeight || 1;
  for (const it of items) {
    const r = it.el.getBoundingClientRect();
    if (r.top >= vh * 1.25) {
      it.cur = 0;
      if (it.inner) it.inner.style.transform = 'scale(1.10)';
      if (it.clip) it.el.style.clipPath = 'inset(5% 6%)';
    }
  }
  ensure();
})();
