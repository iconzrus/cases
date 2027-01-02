/* stage.js — v2 hero showcase controller */
(function () {
  'use strict';
  function init() {
    var root = document.querySelector('.sky-stage');
    if (!root || root.__skyReady) return;
    root.__skyReady = true;
    root.classList.add('sky-js');

    var q = function (name) { return root.querySelector('[data-sky="' + name + '"]'); };
    var hero = q('hero');
    var labelEl = q('label');
    var titleEl = q('title');
    var descEl = q('desc');
    var primaryEl = q('primary');
    var primaryTxt = q('primary-txt');
    var primaryIco = q('primary-ico');
    var secondaryEl = q('secondary');
    var secondaryTxt = q('secondary-txt');
    var countEl = q('count');
    var layerA = q('layer-a');
    var layerB = q('layer-b');
    var strip = q('strip');
    var burger = root.querySelector('.sky-burger');
    var nav = root.querySelector('.sky-nav');
    var brand = q('reset');
    var prevBtn = q('prev');
    var nextBtn = q('next');

    var thumbs = Array.prototype.slice.call(root.querySelectorAll('.sky-thumb'));
    if (!thumbs.length || !layerA || !layerB || !hero) return;

    var scenes = thumbs.map(function (btn) {
      return {
        title: btn.getAttribute('data-title') || '',
        label: btn.getAttribute('data-label') || '',
        desc: btn.getAttribute('data-desc') || '',
        href: btn.getAttribute('data-href') || '#',
        img: btn.getAttribute('data-img') || '',
        cat: btn.getAttribute('data-cat') || '',
        btn: btn
      };
    });
    var total = scenes.length;
    var INTRO = {
      label: labelEl.textContent,
      titleHTML: titleEl.innerHTML,
      desc: descEl.textContent,
      img: 'img/portrait.webp'
    };
    var MODES = {
      all: {
        label: INTRO.label,
        titleHTML: INTRO.titleHTML,
        desc: INTRO.desc,
        cats: null,
        archive: { big: 'Каталог проектов', bigHref: 'works.html', sub: '12 новых проектов', subHref: 'works.html?view=new' }
      },
      ai: {
        label: 'ИИ и автоматизация',
        titleHTML: 'ИИ и боты<br>для бизнеса',
        desc: 'Боты, сверка данных и отчёты по кнопке. Попробуйте демо «Орбита» и «Поток» на тестовых данных.',
        cats: { ai: true },
        archive: { big: 'Автоматизация', bigHref: 'works.html?view=auto', sub: 'Демо «Орбита» и «Поток»', subHref: '#auto' }
      },
      sites: {
        label: 'Сайты и лендинги',
        titleHTML: 'Сайты<br>и лендинги',
        desc: 'Слепите вазу на сайте мастерской «Круг» или рассчитайте стоимость дома в «Тёплом контуре».',
        cats: { works: true },
        archive: { big: 'Сайты и лендинги', bigHref: 'works.html?view=sites', sub: 'Мастерская «Круг»', subHref: 'krug/' }
      },
      video: {
        label: 'Видео',
        titleHTML: 'Видео<br>и анимация',
        desc: 'ИИ-мультфильмы, интро и монтаж роликов для бизнеса. Смотрите «Суперкоманду» — новогодний ИИ-мультфильм.',
        cats: { video: true },
        archive: { big: 'Все видео', bigHref: 'video/', sub: 'Кейс «Суперкоманда»', subHref: 'superkomanda/' }
      }
    };
    var SECTION_MAP = {
      all: { auto: true, works: true, video: true, shift: true },
      ai: { auto: true, works: false, video: false, shift: true },
      sites: { auto: false, works: true, video: false, shift: false },
      video: { auto: false, works: false, video: true, shift: false }
    };
    var mode = 'all';
    var modeBtns = Array.prototype.slice.call(root.querySelectorAll('.sky-mode'));
    var elAuto = document.getElementById('auto');
    var elWorks = document.getElementById('works');
    var elVideo = document.getElementById('video');
    var elShift = document.getElementById('shift');
    var elShiftLead = document.querySelector('.shift-lead');
    var archiveBig = document.querySelector('.archive .archive-big');
    var archiveSub = document.querySelector('.archive .archive-sub');
    var archiveBigTxt = archiveBig ? archiveBig.querySelector('span') : null;
    var archiveSubTxt = archiveSub ? archiveSub.querySelector('span') : null;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)');
    var current = -1;
    var wipeToken = 0;
    var wipeTimer = 0;

    function cssUrl(src) { return 'url("' + String(src).replace(/"/g, '\\"') + '")'; }
    function setLayerImg(layer, src) {
      if (!layer || !src) return;
      layer.style.setProperty('--sky-img', cssUrl(src));
      layer.classList.toggle('with-optic', src === INTRO.img);
    }
    function pad(n) { return n < 10 ? '0' + n : '' + n; }

    function allowed(i) {
      var cats = MODES[mode].cats;
      return !cats || !!cats[scenes[i].cat];
    }
    function visibleIndices() {
      var list = [];
      for (var i = 0; i < total; i++) if (allowed(i)) list.push(i);
      return list;
    }

    function pages() {
      return Math.max(1, Math.round(strip.scrollWidth / Math.max(1, strip.clientWidth)));
    }
    function updateCount() {
      if (!countEl) return;
      var vis = visibleIndices();
      var paging = current < 0 && strip && pages() > 1;
      if (prevBtn) prevBtn.setAttribute('aria-label', paging ? 'Предыдущие проекты' : 'Предыдущий проект');
      if (nextBtn) nextBtn.setAttribute('aria-label', paging ? 'Следующие проекты' : 'Следующий проект');
      if (paging) {
        var page = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
        countEl.textContent = pad(page + 1) + ' / ' + pad(pages());
        return;
      }
      var pos = current < 0 ? 0 : vis.indexOf(current) + 1;
      if (pos < 0) pos = 0;
      countEl.textContent = pad(pos + 1) + ' / ' + pad(vis.length + 1);
    }

    function updateThumbs() {
      thumbs.forEach(function (btn, i) {
        var item = btn.closest ? btn.closest('.sky-item') : null;
        if (item) item.style.display = allowed(i) ? '' : 'none';
        btn.setAttribute('aria-pressed', i === current ? 'true' : 'false');
      });
    }

    function updateModeButtons() {
      modeBtns.forEach(function (btn) {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-sky-filter') === mode ? 'true' : 'false');
      });
    }

    function setShown(el, on) {
      if (!el) return;
      el.style.display = on ? '' : 'none';
    }

    function applySections() {
      var map = SECTION_MAP[mode] || SECTION_MAP.all;
      setShown(elAuto, map.auto);
      setShown(elWorks, map.works);
      setShown(elVideo, map.video);
      setShown(elShiftLead, map.shift);
      setShown(elShift, map.shift);
      var a = MODES[mode].archive;
      if (archiveBig) archiveBig.setAttribute('href', a.bigHref);
      if (archiveBigTxt) archiveBigTxt.textContent = a.big;
      if (archiveSub) archiveSub.setAttribute('href', a.subHref);
      if (archiveSubTxt) archiveSubTxt.textContent = a.sub;
    }

    function setMode(next) {
      if (!MODES[next] || next === mode) return;
      mode = next;
      if (strip) strip.scrollLeft = 0;
      updateModeButtons();
      applySections();
      if (current >= 0 && !allowed(current)) {
        show(-1, { animated: true });
        return;
      }
      fillHero();
      updateThumbs();
      updateCount();
    }

    var bg = root.querySelector('.sky-bg');
    var lens = bg.querySelector('.lens');
    function placeLens() {
      var w = bg.clientWidth, h = bg.clientHeight, unit = Math.max(w / 3061, h / 1312);
      // Same image coordinates as js/eye.js. Keep the lens and flight on the same pixel.
      var target = parseFloat(getComputedStyle(bg).getPropertyValue('--eye-target'));
      var x = Math.min(0, Math.max(w - unit * 3061, w * target - unit * 2074));
      bg.style.setProperty('--portrait-left', x + 'px');
      lens.style.left = (unit * 2074 + x) + 'px';
      lens.style.top = (unit * 464 + (h - unit * 1312) / 2) + 'px';
      bg.style.setProperty('--optic-x', lens.style.left);
      bg.style.setProperty('--optic-y', lens.style.top);
      bg.style.setProperty('--optic-scale', (unit / 3.4).toFixed(6));
    }
    new ResizeObserver(placeLens).observe(bg);
    placeLens();
    function fillHero() {
      if (current < 0) {
        var m = MODES[mode];
        root.setAttribute('data-sky-mode', mode === 'all' ? 'intro' : 'intro-' + mode);
        labelEl.textContent = m.label;
        titleEl.innerHTML = m.titleHTML;
        descEl.textContent = m.desc;
      } else {
        var s = scenes[current];
        root.setAttribute('data-sky-mode', 'scene');
        labelEl.textContent = s.label;
        titleEl.textContent = s.title;
        descEl.textContent = s.desc;
        primaryEl.setAttribute('href', s.href);
        if (primaryTxt) primaryTxt.textContent = s.cat === 'video' ? 'Смотреть кейс' : 'Открыть демо';
        if (primaryIco) primaryIco.textContent = '↗';
        secondaryEl.setAttribute('href', '#top');
        if (secondaryTxt) secondaryTxt.textContent = 'К началу';
      }
    }

    function replayStagger() {
      hero.classList.remove('is-entering');
      void hero.offsetWidth; /* reflow to restart keyframes */
      hero.classList.add('is-entering');
    }

    function wipeTo(src) {
      if (!src) return;
      var token = ++wipeToken;
      window.clearTimeout(wipeTimer);
      layerB.classList.add('no-tr');
      layerB.classList.remove('is-wiping');
      setLayerImg(layerB, src);
      void layerB.offsetWidth;
      layerB.classList.remove('no-tr');
      layerB.classList.add('is-wiping');
      wipeTimer = window.setTimeout(function () {
        if (token !== wipeToken) return;
        setLayerImg(layerA, src);
        layerB.classList.add('no-tr');
        layerB.classList.remove('is-wiping');
        void layerB.offsetWidth;
        layerB.classList.remove('no-tr');
      }, reduce && reduce.matches ? 20 : 920);
    }

    function show(index, opts) {
      opts = opts || {};
      if (index < -1 || index >= total) index = -1;
      if (index >= 0 && !allowed(index)) index = -1;
      if (index === current) return;
      current = index;
      fillHero();
      updateThumbs();
      if (current >= 0) {
        const rail = thumbs[current].closest('.sky-strip');
        var box = thumbs[current].getBoundingClientRect();
        var edge = rail.getBoundingClientRect();
        if (box.left < edge.left - 1 || box.right > edge.right + 1) rail.scrollLeft += box.left - edge.left;
      }
      updateCount();
      wipeTo(current < 0 ? INTRO.img : scenes[current].img);
      replayStagger();
      closeMenu();
    }

    if (strip) {
      strip.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.sky-thumb') : null;
        if (!btn || !root.contains(btn)) return;
        var idx = parseInt(btn.getAttribute('data-index'), 10);
        if (isNaN(idx)) idx = thumbs.indexOf(btn);
        if (idx >= 0) show(idx, { animated: true });
      });
    }

    if (strip) {
      strip.addEventListener('scroll', updateCount, {passive:true});
      window.addEventListener('resize', updateCount);
    }
    function move(dir) {
      if (strip && current < 0 && pages() > 1) {
        var n = pages();
        var page = Math.round(strip.scrollLeft / strip.clientWidth);
        var target = (page + dir + n) % n;
        strip.scrollTo({left:target * (strip.scrollWidth - strip.clientWidth) / (n - 1),behavior:reduce && reduce.matches ? 'instant' : 'smooth'});
        return;
      }
      var vis = visibleIndices();
      if (!vis.length || current < 0) {
        show(dir > 0 ? vis[0] : vis[vis.length - 1], { animated: true });
        return;
      }
      var pos = vis.indexOf(current);
      var np = pos + dir;
      if (pos < 0 || np < 0 || np >= vis.length) show(-1, { animated: true });
      else show(vis[np], { animated: true });
    }
    if (prevBtn) prevBtn.addEventListener('click', function () { move(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { move(1); });

    if (modeBtns.length) {
      modeBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          setMode(btn.getAttribute('data-sky-filter') || 'all');
        });
      });
    }

    /* anchor links: bring back a section hidden by the current filter first */
    function ensureVisibleFor(id) {
      if (!id) return;
      var next = id === 'works' ? 'sites' : id === 'video' ? 'video' : (id === 'auto' || id === 'shift') ? 'ai' : null;
      if (!next || mode === 'all' || next === mode) return;
      var btn = root.querySelector('[data-sky-filter="' + next + '"]');
      if (btn) btn.click();
    }
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a) return;
      var id = (a.getAttribute('href') || '').slice(1);
      if (!id || id === 'top') return;
      ensureVisibleFor(id);
    }, true);
    function onHash() {
      var id = '';
      try { id = decodeURIComponent((window.location.hash || '').slice(1)); } catch (err) { id = (window.location.hash || '').slice(1); }
      if (!id) return;
      ensureVisibleFor(id);
      var el = document.getElementById(id);
      if (!el) return;
      window.requestAnimationFrame(function () {
        try { el.scrollIntoView({ block: 'start' }); } catch (err) { el.scrollIntoView(); }
      });
    }
    window.addEventListener('hashchange', onHash);
    if (window.location.hash) onHash();

    if (brand) brand.addEventListener('click', function (e) {
      e.preventDefault();
      show(-1, { animated: true });
      try { window.scrollTo({ top: 0, behavior: reduce && reduce.matches ? 'auto' : 'smooth' }); }
      catch (err) { window.scrollTo(0, 0); }
    });

    if (secondaryEl) secondaryEl.addEventListener('click', function (e) {
      if (current >= 0) { e.preventDefault(); show(-1, { animated: true }); }
    });

    /* keyboard: arrows cycle works, Escape/Home return to start */
    function inView() {
      var r = root.getBoundingClientRect();
      return !root.inert && r.bottom > 0 && r.top < window.innerHeight && getComputedStyle(root).visibility !== "hidden";
    }
    document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
      if (e.key === 'Escape') {
        if (root.classList.contains('is-menu-open')) {
          closeMenu();
          if (burger) burger.focus();
        } else if (current >= 0) {
          show(-1, { animated: true });
        }
        return;
      }
      if (!inView()) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); if (nextBtn) nextBtn.click(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (prevBtn) prevBtn.click(); }
      else if (e.key === 'Home') { e.preventDefault(); show(-1, { animated: true }); }
    });

    /* swipe on the stage itself (filmstrip keeps its own horizontal scroll) */
    var touchX = 0, touchY = 0, touchOk = false;
    root.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { touchOk = false; return; }
      var t = e.target;
      if (t && t.closest && t.closest('.sky-modes, .sky-strip, .sky-burger, .sky-cta, .sky-thumb-go')) {
        touchOk = false;
        return;
      }
      touchOk = true;
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
    }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (!touchOk || !e.changedTouches.length) return;
      touchOk = false;
      var dx = e.changedTouches[0].clientX - touchX;
      var dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      if (dx < 0) { if (nextBtn) nextBtn.click(); }
      else { if (prevBtn) prevBtn.click(); }
    }, { passive: true });

    /* mobile menu */
    function closeMenu() {
      root.classList.remove('is-menu-open');
      if (burger) burger.setAttribute('aria-expanded', 'false');
    }
    if (burger) {
      burger.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = root.classList.toggle('is-menu-open');
        burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    if (nav) {
      nav.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('a') : null;
        if (a) closeMenu();
      });
    }
    document.addEventListener('click', function (e) {
      if (!root.classList.contains('is-menu-open')) return;
      if (nav && nav.contains(e.target)) return;
      if (burger && burger.contains(e.target)) return;
      closeMenu();
    });

    /* subtle backdrop parallax on fine pointers */
    var raf = 0, tx = 0, ty = 0;
    function applyParallax() {
      raf = 0;
      root.style.setProperty('--sky-mx', tx.toFixed(3));
      root.style.setProperty('--sky-my', ty.toFixed(3));
    }
    if (!(reduce && reduce.matches)) {
      root.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch' || (finePointer && !finePointer.matches)) return;
        var r = root.getBoundingClientRect();
        if (!r.width || !r.height) return;
        tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
        ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
        if (!raf) raf = window.requestAnimationFrame(applyParallax);
      }, { passive: true });
      root.addEventListener('pointerleave', function () {
        tx = 0;
        ty = 0;
        if (!raf) raf = window.requestAnimationFrame(applyParallax);
      });
    }

    /* boot: paint intro without a wipe, replay stagger */
    setLayerImg(layerA, INTRO.img);
    applySections();
    updateModeButtons();
    updateThumbs();
    updateCount();
    replayStagger();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
