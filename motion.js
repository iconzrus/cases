(() => {
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sticky header
  const head = document.getElementById('head');
  const onScroll = () => head.classList.toggle('scrolled', window.scrollY > 4);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Reveal: только под html.js (CSS), один раз, ступень 70ms, не больше 4
  const items = Array.from(document.querySelectorAll('[data-reveal]'));
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0 });
    items.forEach((item) => {
      const sibs = Array.from(item.parentElement.children)
        .filter((n) => n.hasAttribute && n.hasAttribute('data-reveal'));
      const step = Math.min(3, Math.max(0, sibs.indexOf(item)));
      item.style.transitionDelay = (step * 70) + 'ms';
      io.observe(item);
    });
  } else {
    items.forEach((item) => item.classList.add('is-in'));
  }

  // Живая сверка 1С и банка: автозапуск по IntersectionObserver 0.4,
  // повтор по кнопке, reduced-motion сразу финал
  const panel = document.querySelector('.panel');
  if (panel) {
    const rows = Array.prototype.slice.call(panel.querySelectorAll('.rrow[data-status]'));
    const foot = panel.querySelector('.pfoot');
    const btn = document.getElementById('recon-run');
    let running = false;
    const apply = (r) => {
      const s = r.getAttribute('data-status');
      const cell = r.querySelector('.status');
      r.classList.toggle('warn', s === 'warn' || s === 'warn2');
      if (s === 'warn') cell.innerHTML = 'расхождение&nbsp;<span class="num">3 000</span>';
      else if (s === 'warn2') cell.textContent = 'нет в банке';
      else cell.textContent = 'совпало';
    };
    const reset = () => {
      rows.forEach((r) => {
        r.classList.remove('warn');
        r.querySelector('.status').textContent = '';
      });
      foot.hidden = true;
    };
    const run = () => {
      if (running) return;
      running = true;
      reset();
      if (reduced) {
        rows.forEach(apply);
        foot.hidden = false;
        running = false;
        return;
      }
      rows.forEach((r, i) => {
        setTimeout(() => {
          apply(r);
          if (i === rows.length - 1) {
            setTimeout(() => { foot.hidden = false; running = false; }, 180);
          }
        }, i * 90);
      });
    };
    if (!reduced) {
      reset();
      if ('IntersectionObserver' in window) {
        const io2 = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            io2.disconnect();
            run();
          });
        }, { threshold: 0.4 });
        io2.observe(panel);
      } else {
        foot.hidden = false;
      }
    }
    btn.addEventListener('click', run);
  }
})();

/* Одновременно играет только одно видео */
document.addEventListener('play', (e) => {
  document.querySelectorAll('video').forEach((v) => { if (v !== e.target) v.pause(); });
}, true);
