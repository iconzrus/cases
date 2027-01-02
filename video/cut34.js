(() => {
  'use strict';
  const player = document.getElementById('cinePlayer');
  if (!player) return;
  const frame = player.querySelector('.cine-frame');
  const initialVid = player.querySelector('#cineVid');
  const playBtn = player.querySelector('.cine-play');
  const playLabel = player.querySelector('.cine-play-label');
  const titleEl = player.querySelector('#cineTitle');
  const lenEl = player.querySelector('#cineLen');
  const tabs = Array.from(player.querySelectorAll('.cine-tab'));
  if (!frame || !initialVid || !playBtn) return;

  let vid = initialVid;

  function showOverlay(label) {
    if (!vid) return;
    vid.controls = false;
    if (playLabel && label) playLabel.textContent = label;
    playBtn.hidden = false;
  }
  function hideOverlay() {
    if (!vid) return;
    vid.controls = true;
    playBtn.hidden = true;
  }
  function start() {
    const v = vid;
    if (!v) return;
    v.muted = false;
    let pr = null;
    try { pr = v.play(); } catch (e) {
      if (v === vid) showOverlay('Смотреть со звуком');
      return;
    }
    if (pr && pr.catch) {
      pr.catch(() => {
        if (v !== vid) return;
        showOverlay('Смотреть со звуком');
      });
    }
  }

  function attach(v) {
    v.addEventListener('play', () => { if (v === vid) hideOverlay(); });
    v.addEventListener('ended', () => { if (v === vid) showOverlay('Смотреть снова'); });
    v.addEventListener('error', () => { if (v === vid) showOverlay('Смотреть со звуком'); });
  }

  function makeVideo(tab) {
    const src = tab.getAttribute('data-src') || '';
    const poster = tab.getAttribute('data-poster') || '';
    const vert = tab.getAttribute('data-format') === '9:16';
    const v = document.createElement('video');
    v.id = 'cineVid';
    v.setAttribute('playsinline', '');
    v.setAttribute('preload', 'metadata');
    v.setAttribute('width', vert ? '1080' : '1920');
    v.setAttribute('height', vert ? '1920' : '1080');
    v.setAttribute('aria-label', tab.getAttribute('data-title') || '');
    if (poster) v.setAttribute('poster', poster);
    if (src) v.setAttribute('src', src);
    v.controls = false;
    return v;
  }

  function mount(tab) {
    const prev = vid;
    const nv = makeVideo(tab);
    vid = nv;
    attach(nv);
    if (prev) {
      try { prev.pause(); } catch (e) {}
      try { prev.removeAttribute('src'); prev.load(); } catch (e) {}
      prev.remove();
    }
    frame.insertBefore(nv, playBtn);
    player.classList.toggle('is-vert', tab.getAttribute('data-format') === '9:16');
    showOverlay('Смотреть со звуком');
  }

  vid.controls = false;
  attach(vid);

  playBtn.addEventListener('click', start);

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const wasOn = tab.classList.contains('is-on');
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-on', on);
        t.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (!wasOn) {
        mount(tab);
        if (titleEl) titleEl.textContent = tab.getAttribute('data-title') || '';
        if (lenEl) lenEl.textContent = tab.getAttribute('data-len') || '';
        playBtn.setAttribute('aria-label', 'Смотреть «' + (tab.getAttribute('data-title') || '') + '» со звуком');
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
