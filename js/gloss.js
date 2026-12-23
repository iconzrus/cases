(() => {
  'use strict';
  const doc = document;
  const scene = doc.querySelector('.wk-gloss .pg-grid');
  const media = doc.querySelector('.wk-gloss .gl-media');
  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fine = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);

  // intro: line slides 6% -> 60% once the scene is 45% visible, cancelled by mouse
  let animId = 0;
  let introDone = false;

  function setX(pct) {
    if (media) media.style.setProperty('--gl-x', pct + '%');
  }

  function stopIntro() {
    if (animId) { cancelAnimationFrame(animId); animId = 0; }
  }

  function playIntro() {
    if (introDone) return;
    introDone = true;
    const from = 6;
    const to = 60;
    const dur = 1800;
    const t0 = performance.now();
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = (now) => {
      animId = 0;
      const t = Math.min(1, Math.max(0, (now - t0) / dur));
      setX((from + (to - from) * ease(t)).toFixed(2));
      if (t < 1) animId = requestAnimationFrame(step);
      else setX('60');
    };
    animId = requestAnimationFrame(step);
  }

  if (media && scene) {
    if (!reduced) {
      setX('6');
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          if (entries.some((en) => en.isIntersecting && en.intersectionRatio >= 0.45)) {
            io.disconnect();
            playIntro();
          }
        }, { threshold: [0.45] });
        io.observe(scene);
      } else {
        playIntro();
      }
    }
    // horizontal swipe: clean on the left, dirty with headlight on the right
    scene.addEventListener('pointermove', (e) => {
      if (reduced || e.pointerType === 'touch') return;
      introDone = true;
      stopIntro();
      if (!fine) return;
      const r = media.getBoundingClientRect();
      if (!r.width) return;
      let pct = ((e.clientX - r.left) / r.width) * 100;
      if (pct < 6) pct = 6;
      if (pct > 94) pct = 94;
      setX(pct.toFixed(2));
    });
  }

  // fullscreen dialog with lazy iframe: created on open, destroyed on close
  const dlg = doc.getElementById('gl-dlg');
  const frame = dlg ? dlg.querySelector('.gl-frame') : null;
  const back = dlg ? dlg.querySelector('.gl-back') : null;
  const xBtn = dlg ? dlg.querySelector('.gl-x') : null;
  let iframe = null;
  let opener = null;
  let savedY = 0;

  function destroyFrame() {
    if (iframe) {
      try { iframe.src = 'about:blank'; } catch (e) {}
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      iframe = null;
    }
    doc.documentElement.classList.remove('gl-open');
    window.scrollTo(0, savedY);
    if (opener && opener.focus) {
      try { opener.focus({ preventScroll: true }); } catch (e) { opener.focus(); }
    }
    opener = null;
  }

  function openGloss(from) {
    const src = (from && from.dataset && from.dataset.demoSrc) || 'gloss/index.html';
    const title = (from && from.dataset && from.dataset.demoTitle) || 'Глянец, демо';
    if (!dlg || !frame) { window.location.href = src; return; }
    if (dlg.open) return;
    opener = from || doc.activeElement;
    savedY = window.scrollY || window.pageYOffset || 0;
    iframe = doc.createElement('iframe');
    iframe.src = src;
    iframe.title = title;
    iframe.setAttribute('allow', 'fullscreen');
    frame.appendChild(iframe);
    dlg.setAttribute('aria-label', title);
    doc.documentElement.classList.add('gl-open');
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    if (back && back.focus) back.focus({ preventScroll: true });
  }

  function closeGloss() {
    if (!dlg) return;
    if (dlg.open && typeof dlg.close === 'function') {
      dlg.close();
    } else {
      if (dlg.open) dlg.removeAttribute('open');
      destroyFrame();
    }
  }

  if (dlg && frame) {
    doc.addEventListener('click', (e) => {
      const t = e.target && e.target.closest ? e.target.closest('[data-gloss-open]') : null;
      if (!t || e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      openGloss(t);
    });
    if (back) back.addEventListener('click', closeGloss);
    if (xBtn) xBtn.addEventListener('click', closeGloss);
    dlg.addEventListener('close', destroyFrame);
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeGloss(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeGloss(); });
    window.addEventListener('message', (e) => {
      if (!iframe || e.source !== iframe.contentWindow) return;
      if (e.data === 'gloss:close') closeGloss();
    });
  }
})();
