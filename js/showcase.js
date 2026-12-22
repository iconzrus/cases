(() => {
  'use strict';
  const doc = document;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (reduced) return;

  // ---------- mafia: scroll zoom + card fan reveal ----------
  const mafia = doc.querySelector('.mafia');
  const mafiaVideo = mafia ? mafia.querySelector('.mafia-media video') : null;
  const fan = mafia ? mafia.querySelector('.mafia-fan') : null;

  if (fan) {
    doc.documentElement.classList.add('fan-js');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => {
        for (const e of es) {
          if (e.isIntersecting) { fan.classList.add('in'); io.disconnect(); }
        }
      }, { threshold: .18 });
      io.observe(mafia);
    } else {
      fan.classList.add('in');
    }
  }

  // ---------- contact: macro eye drifts on scroll ----------
  const eye = doc.getElementById('contact');
  const eyeImg = eye ? eye.querySelector('.ct-eye img') : null;

  let rafId = 0, running = false, vh = window.innerHeight || 1;

  function frame() {
    rafId = 0;
    if (doc.hidden) { running = false; return; }
    vh = window.innerHeight || 1;
    let active = false;

    if (mafia && mafiaVideo) {
      const r = mafia.getBoundingClientRect();
      if (r.bottom > -vh * .25 && r.top < vh * 1.25) {
        active = true;
        const t = clamp((vh - r.top) / (vh * .5 + r.height * .35), 0, 1);
        // ease-out: quick settle as the poster enters
        const e = 1 - Math.pow(1 - t, 2);
        const z = 1.12 - .12 * e;
        mafiaVideo.style.setProperty('--mf-zoom', z.toFixed(4));
      }
    }

    if (eye && eyeImg) {
      const r = eye.getBoundingClientRect();
      if (r.bottom > -vh * .25 && r.top < vh * 1.25) {
        active = true;
        const q = clamp((vh - r.top) / (vh + r.height), 0, 1);
        const shift = (0.5 - q) * 56; // +28px .. -28px
        eyeImg.style.setProperty('--ey', shift.toFixed(2) + 'px');
      }
    }

    if (active) rafId = requestAnimationFrame(frame); else running = false;
  }

  function ensure() {
    if (running || doc.hidden) return;
    running = true;
    rafId = requestAnimationFrame(frame);
  }

  if (mafia || eye) {
    window.addEventListener('scroll', ensure, { passive: true });
    window.addEventListener('resize', ensure, { passive: true });
    doc.addEventListener('visibilitychange', () => { if (!doc.hidden) ensure(); });
    // initial state for below-the-fold zoom
    vh = window.innerHeight || 1;
    if (mafia && mafiaVideo) {
      const r = mafia.getBoundingClientRect();
      if (r.top >= vh) mafiaVideo.style.setProperty('--mf-zoom', '1.12');
    }
    ensure();
  }
})();
