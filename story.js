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

  /* Teplo: thermal spotlight follows pointer; range moves it on touch */
  (function thermo() {
    const media = doc.querySelector('[data-thermo]');
    if (!media) return;
    const work = media.closest('.work') || doc;
    const input = work.querySelector('[data-thermo-range]');
    const setRange = (x) => {
      const v = clamp(x, 0, 100);
      media.style.setProperty('--mx', v.toFixed(1) + '%');
      media.style.setProperty('--my', '44%');
      if (input) input.value = String(Math.round(clamp(v, parseFloat(input.min) || 0, parseFloat(input.max) || 100)));
    };
    if (input) {
      setRange(parseFloat(input.value) || 62);
      input.addEventListener('input', () => setRange(parseFloat(input.value) || 0));
    } else {
      setRange(62);
    }
    media.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = media.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100);
      const y = clamp(((e.clientY - r.top) / r.height) * 100, 0, 100);
      media.style.setProperty('--mx', x.toFixed(1) + '%');
      media.style.setProperty('--my', y.toFixed(1) + '%');
      if (input) input.value = String(Math.round(clamp(x, parseFloat(input.min) || 0, parseFloat(input.max) || 100)));
    }, { passive: true });
  })();

  /* Krug: scroll-scrubbed sequence, 16 frames loaded lazily */
  (function krug() {
    const el = doc.querySelector('[data-krug]');
    if (!el) return;
    const img = el.querySelector('.krug-img');
    const frames = (el.getAttribute('data-frames') || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!img || !frames.length) return;
    const n = frames.length;
    const cache = new Array(n).fill(null);
    let cur = -1;
    let started = false;
    function load() {
      if (started) return;
      started = true;
      frames.forEach((src, i) => {
        const im = new Image();
        im.decoding = 'async';
        cache[i] = im;
        im.onload = () => {
          if (cur === i) img.src = frames[i];
        };
        im.src = src;
      });
    }
    function show(i) {
      if (i === cur || i < 0 || i >= n) return;
      cur = i;
      const im = cache[i];
      if (i === 0) { img.src = frames[0]; return; }
      if (im && im.complete && im.naturalWidth) img.src = frames[i];
    }
    function apply() {
      if (!started) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      if (r.bottom < -120 || r.top > vh + 120) return;
      const p = clamp((vh - r.top) / (vh + r.height), 0, 1);
      show(Math.round(p * (n - 1)));
    }
    if (reduced()) {
      cur = Math.round((n - 1) / 2);
      load();
      return;
    }
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          io.disconnect();
          load();
          apply();
        });
      }, { rootMargin: '600px 0px' });
      io.observe(el);
    } else {
      load();
      apply();
    }
    rafList.push(apply);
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
