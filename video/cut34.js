(() => {
  'use strict';
  const player = document.getElementById('cinePlayer');
  if (!player) return;
  const vid = player.querySelector('#cineVid');
  const playBtn = player.querySelector('.cine-play');
  const playLabel = player.querySelector('.cine-play-label');
  const titleEl = player.querySelector('#cineTitle');
  const lenEl = player.querySelector('#cineLen');
  const tabs = Array.from(player.querySelectorAll('.cine-tab'));
  if (!vid || !playBtn) return;

  vid.controls = false;
  function showOverlay(label) {
    vid.controls = false;
    if (playLabel && label) playLabel.textContent = label;
    playBtn.hidden = false;
  }
  function hideOverlay() { vid.controls = true; playBtn.hidden = true; }
  function start() {
    vid.muted = false;
    const pr = vid.play();
    if (pr && pr.catch) pr.catch(() => { showOverlay('Смотреть со звуком'); });
  }

  playBtn.addEventListener('click', start);
  vid.addEventListener('play', hideOverlay);
  vid.addEventListener('ended', () => showOverlay('Смотреть снова'));

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const wasOn = tab.classList.contains('is-on');
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-on', on);
        t.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (!wasOn) {
        try { vid.pause(); } catch (e) {}
        const src = tab.getAttribute('data-src');
        const poster = tab.getAttribute('data-poster');
        if (src) vid.setAttribute('src', src);
        if (poster) vid.setAttribute('poster', poster);
        player.classList.toggle('is-vert', tab.getAttribute('data-format') === '9:16');
        vid.setAttribute('aria-label', tab.dataset.title);
        if (titleEl) titleEl.textContent = tab.getAttribute('data-title') || '';
        if (lenEl) lenEl.textContent = tab.getAttribute('data-len') || '';
        if (playBtn) playBtn.setAttribute('aria-label', 'Смотреть «' + (tab.getAttribute('data-title') || '') + '» со звуком');
        try { vid.load(); } catch (e) {}
        showOverlay('Смотреть со звуком');
      }
      start();
      requestAnimationFrame(() => {
        const box = player.getBoundingClientRect();
        if (box.top < 0 || box.bottom > innerHeight) {
          player.scrollIntoView({block: 'center', behavior: 'instant'});
        }
      });
    });
  });
})();
