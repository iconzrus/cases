(() => {
  'use strict';
  const doc = document;
  const media = doc.querySelector('.wk-gloss .gl-media');
  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fine = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);

  // horizontal swipe: clean on the left, dirty with headlight on the right
  if (media && fine && !reduced) {
    media.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = media.getBoundingClientRect();
      if (!r.width) return;
      let pct = ((e.clientX - r.left) / r.width) * 100;
      if (pct < 6) pct = 6;
      if (pct > 94) pct = 94;
      media.style.setProperty('--gl-x', pct.toFixed(2) + '%');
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
    if (!dlg || !frame) { window.location.href = 'gloss/index.html'; return; }
    if (dlg.open) return;
    opener = from || doc.activeElement;
    savedY = window.scrollY || window.pageYOffset || 0;
    iframe = doc.createElement('iframe');
    iframe.src = 'gloss/index.html';
    iframe.title = 'Глянец — демо';
    iframe.setAttribute('allow', 'fullscreen');
    frame.appendChild(iframe);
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
