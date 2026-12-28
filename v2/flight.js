/* flight.js — "eyeflight": cinematic hero -> Orbita transition for index.html.
   Works with the wrappers the page provides: .runway#top > .sky-stage >
   (.camera > .sky-bg > .lens) + .sky-tint + .iris. Styles live in v2/flight.css.
   Active only on data-sky-mode="intro", with motion allowed and when the
   measured hero fits the viewport (<= 1.09 * innerHeight). Scene mode and
   reduced motion fall back to the untouched hero. */
(function () {
  'use strict';

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function pxLen(v, ref, fb) {
    if (v == null) return fb;
    var s = String(v);
    var n = parseFloat(s);
    if (!isFinite(n)) return fb;
    return s.indexOf('%') >= 0 ? n / 100 * ref : n;
  }
  function parseMatrix(str) {
    if (!str || str === 'none') return null;
    if (window.DOMMatrixReadOnly) {
      try {
        var dm = new window.DOMMatrixReadOnly(str);
        return { a: dm.a, b: dm.b, c: dm.c, d: dm.d, e: dm.e, f: dm.f };
      } catch (err) {}
    }
    var m3 = str.match(/^matrix3d\(([^)]+)\)$/);
    if (m3) {
      var v = m3[1].split(',');
      return { a: +v[0], b: +v[1], c: +v[4], d: +v[5], e: +v[12], f: +v[13] };
    }
    var m2 = str.match(/^matrix\(([^)]+)\)$/);
    if (m2) {
      var w = m2[1].split(',');
      return { a: +w[0], b: +w[1], c: +w[2], d: +w[3], e: +w[4], f: +w[5] };
    }
    return null;
  }

  /* timeline: normalised progress p over the runway scroll range [0,1] */
  var SCALE_MAX = 11;    /* drive curve, softened to <6x at the pupil */
  var ZOOM_END = 0.80;   /* zoom reaches max when the iris covers the stage */
  var FOCUS_END = 0.52;  /* lens centre arrives at the viewport centre */
  var IRIS_IN = 0.39;
  var IRIS_OUT = 0.80;
  var STAGE_FADE = 0.80; /* cross-fade the whole stage over .spread--orbit */
  var TINT_FROM = 0.01, TINT_TO = 0.23;
  var UI_DUR = 0.06;
  var UI_LIFT = 22;
  var FLY_AT = 0.02;

  function init() {
    var runway = document.querySelector('.runway');
    var stage = runway ? runway.querySelector('.sky-stage') : null;
    if (!runway || !stage) return;
    var camera = stage.querySelector('.camera');
    var bg = stage.querySelector('.sky-bg');
    var lens = bg ? bg.querySelector('.lens') : null;
    var tint = stage.querySelector('.sky-tint');
    var iris = stage.querySelector('.iris');
    var autoSec = document.getElementById('auto');
    if (!bg || !lens || !camera || !iris) return;
    if (runway.__flightReady) return;
    runway.__flightReady = true;

    /* UI elements that fade/slide away, staggered across .01-.26 */
    var items = [];
    function add(el, s, d) {
      if (!el) return;
      items.push({ el: el, s: s, d: d || UI_DUR, op: -1, y: 0, vis: null });
    }
    add(stage.querySelector('.sky-brand'), 0.010);
    add(stage.querySelector('.sky-nav'), 0.020);
    add(stage.querySelector('.sky-cta'), 0.028);
    add(stage.querySelector('.sky-burger'), 0.028);
    add(stage.querySelector('.sky-kicker'), 0.040);
    add(stage.querySelector('.sky-title'), 0.060);
    add(stage.querySelector('.sky-sub'), 0.085);
    add(stage.querySelector('.sky-actions'), 0.110);
    add(stage.querySelector('.sky-foot-label'), 0.130);
    var thumbs = stage.querySelectorAll('.sky-item');
    for (var i = 0; i < thumbs.length; i++) add(thumbs[i], 0.140 + i * 0.012);
    add(stage.querySelector('.sky-ctrl'), 0.190);

    var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var enabled = false;
    var dirty = true;
    var lastP = -1;
    var inertOn = false;
    var stageOpSet = false;
    var tintOp = -1;
    var raf = 0, refreshRaf = 0;
    var W = 0, H = 0, stageH = 0, delta = 1, runwayTop = 0;
    var geo = { bl: 0, bt: 0, bw: 1, bh: 1, lx: 0, ly: 0 };

    function hasClass(name) { return runway.classList.contains(name); }
    function setClass(name, on) {
      if (on) { if (!hasClass(name)) runway.classList.add(name); }
      else if (hasClass(name)) runway.classList.remove(name);
    }

    /* Measure layout boxes once per resize / mode change (never per frame). */
    function measure() {
      W = stage.clientWidth || stage.offsetWidth || 1;
      H = stage.clientHeight || stage.offsetHeight || 1;
      stageH = stage.offsetHeight || H;
      runway.style.setProperty('--travel', stageH + 'px');
      var vh = window.innerHeight || document.documentElement.clientHeight || H;
      var sy = window.pageYOffset || document.documentElement.scrollTop || 0;
      runwayTop = runway.getBoundingClientRect().top + sy;
      delta = Math.max(1, (runway.offsetHeight || stageH) - stageH);

      var bcs = null;
      try { bcs = getComputedStyle(bg); } catch (e1) {}
      var bl = pxLen(bcs && bcs.left, W, NaN);
      var bt = pxLen(bcs && bcs.top, H, NaN);
      var bw = pxLen(bcs && bcs.width, W, NaN);
      var bh = pxLen(bcs && bcs.height, H, NaN);
      if (!isFinite(bl)) bl = bg.offsetLeft;
      if (!isFinite(bt)) bt = bg.offsetTop;
      if (!isFinite(bw) || bw <= 0) bw = bg.offsetWidth || W;
      if (!isFinite(bh) || bh <= 0) bh = bg.offsetHeight || H;

      /* .lens is centred by left/top + translate(-50%,-50%) inside .sky-bg,
         so its visual centre is the resolved left/top value. */
      var lcs = null;
      try { lcs = getComputedStyle(lens); } catch (e2) {}
      var lx = pxLen(lcs && lcs.left, bw, NaN);
      var ly = pxLen(lcs && lcs.top, bh, NaN);
      if (!isFinite(lx)) lx = lens.offsetLeft || bw * 0.69;
      if (!isFinite(ly)) ly = lens.offsetTop || bh * 0.4;

      geo.bl = bl; geo.bt = bt; geo.bw = bw; geo.bh = bh; geo.lx = lx; geo.ly = ly;
    }

    /* Lens visual centre in .camera coordinates: .sky-bg offset + its computed
       transform (pointer parallax translate + 1.035 scale around its own centre). */
    function lensTarget() {
      var m = null;
      try { m = parseMatrix(getComputedStyle(bg).transform); } catch (e) {}
      var a = 1, b = 0, c = 0, d = 1, e = 0, f = 0;
      if (m) { a = m.a; b = m.b; c = m.c; d = m.d; e = m.e; f = m.f; }
      var dx = geo.lx - geo.bw / 2;
      var dy = geo.ly - geo.bh / 2;
      return {
        x: geo.bl + geo.bw / 2 + a * dx + c * dy + e,
        y: geo.bt + geo.bh / 2 + b * dx + d * dy + f
      };
    }

    function clearItemStyles() {
      for (var k = 0; k < items.length; k++) {
        var it = items[k];
        it.op = -1; it.y = 0; it.vis = null;
        it.el.style.removeProperty('opacity');
        it.el.style.removeProperty('translate');
        it.el.style.removeProperty('visibility');
      }
    }

    /* back to the untouched hero (p = 0) without leaving the flight enabled */
    function resetVisuals() {
      camera.style.removeProperty('transform');
      iris.style.removeProperty('--iris-x');
      iris.style.removeProperty('--iris-y');
      iris.style.removeProperty('--iris-r');
      setClass('fl-fly', false);
      setClass('fl-iris', false);
      setClass('fl-done', false);
      if (tint) tint.style.removeProperty('opacity');
      tintOp = -1;
      if (stageOpSet) { stage.style.removeProperty('opacity'); stageOpSet = false; }
      if (inertOn) { stage.removeAttribute('inert'); inertOn = false; }
      clearItemStyles();
    }

    function render() {
      if (!enabled) return;
      var sc = window.pageYOffset || document.documentElement.scrollTop || 0;
      var p = clamp((sc - runwayTop) / delta, 0, 1);
      if (p === lastP && !dirty) return;
      dirty = false;
      lastP = p;

      /* .spread--orbit sits under the hero, it slides flush with the top at p=1 */
      if (autoSec) {
        var off = p <= 0 ? -stageH : -(stageH * (1 - p));
        autoSec.style.setProperty('--flight-offset', (Math.abs(off) < 0.05 ? 0 : off).toFixed(2) + 'px');
      }
      if (p <= 0) { resetVisuals(); return; }

      setClass('fl-fly', p > FLY_AT);
      setClass('fl-done', p >= 0.9995);

      /* 1. UI: staggered slide-up fades inside .01-.26 */
      for (var k = 0; k < items.length; k++) {
        var it = items[k];
        var t = clamp((p - it.s) / it.d, 0, 1);
        var e = t <= 0 ? 0 : (t >= 1 ? 1 : t * t * (3 - 2 * t));
        var op = 1 - e;
        if (it.op !== op) {
          it.op = op;
          if (op === 1) it.el.style.removeProperty('opacity');
          else it.el.style.setProperty('opacity', op.toFixed(3), 'important');
        }
        var yy = -UI_LIFT * e;
        if (it.y !== yy) {
          it.y = yy;
          if (yy === 0) it.el.style.removeProperty('translate');
          else it.el.style.translate = '0 ' + yy.toFixed(2) + 'px';
        }
        var hide = t >= 1;
        if (it.vis !== hide) {
          it.vis = hide;
          it.el.style.visibility = hide ? 'hidden' : '';
        }
      }

      /* 2. sky-tint fades out */
      if (tint) {
        var tt = clamp((p - TINT_FROM) / (TINT_TO - TINT_FROM), 0, 1);
        var to = 1 - smooth(tt);
        if (tintOp !== to) {
          tintOp = to;
          if (to >= 1) tint.style.removeProperty('opacity');
          else tint.style.opacity = to.toFixed(3);
        }
      }

      /* 3. camera: exponential zoom to the real lens centre, then keep it centred */
      var tgt = lensTarget();
      var S = Math.pow(SCALE_MAX, clamp(p / ZOOM_END, 0, 1));
      // Ease into the optical limit while the iris takes over the frame.
      if (S > 3.3) S = 3.3 + 2.65 * (1 - Math.exp(-(S - 3.3) / 2.65));
      var kf = smooth(clamp(p / FOCUS_END, 0, 1));
      var Lx = tgt.x + (W / 2 - tgt.x) * kf;
      var Ly = tgt.y + (H / 2 - tgt.y) * kf;
      var Tx = Lx - S * tgt.x;
      var Ty = Ly - S * tgt.y;
      /* keep the visible window inside the sky plate: no black/empty edges */
      var mx = Math.max(2, W * 0.004), my = Math.max(2, H * 0.004);
      var loX = W - S * (geo.bl + geo.bw - mx), hiX = -S * (geo.bl + mx);
      var loY = H - S * (geo.bt + geo.bh - my), hiY = -S * Math.min(0, geo.bt + my);
      if (loX > hiX) { var cx = (loX + hiX) / 2; loX = hiX = cx; }
      if (loY > hiY) { var cy = (loY + hiY) / 2; loY = hiY = cy; }
      Tx = clamp(Tx, loX, hiX);
      Ty = clamp(Ty, loY, hiY);
      camera.style.transform = 'translate3d(' + Tx.toFixed(2) + 'px,' + Ty.toFixed(2) + 'px,0) scale(' + S.toFixed(4) + ')';

      /* 4. iris portal opens from the actual on-screen pupil (.39 -> .80) */
      var iOn = p >= IRIS_IN;
      setClass('fl-iris', iOn);
      if (iOn) {
        var ex = Tx + S * tgt.x;   /* projected lens centre after clamping */
        var ey = Ty + S * tgt.y;
        var it2 = clamp((p - IRIS_IN) / (IRIS_OUT - IRIS_IN), 0, 1);
        var ie = Math.pow(it2, 1.75);
        var rx = Math.max(ex, W - ex), ry = Math.max(ey, H - ey);
        var r = (Math.sqrt(rx * rx + ry * ry) + 2) * ie;
        iris.style.setProperty('--iris-x', ex.toFixed(1) + 'px');
        iris.style.setProperty('--iris-y', ey.toFixed(1) + 'px');
        iris.style.setProperty('--iris-r', r.toFixed(1) + 'px');
      }

      /* 5. .80 -> 1: fade the whole stage over .spread--orbit, then hide it */
      if (p > STAGE_FADE) {
        var ft = clamp((p - STAGE_FADE) / (1 - STAGE_FADE), 0, 1);
        var so = 1 - smooth(ft);
        stage.style.opacity = so.toFixed(3);
        stageOpSet = true;
      } else if (stageOpSet) {
        stage.style.removeProperty('opacity');
        stageOpSet = false;
      }
      if (p >= 0.96) {
        if (!inertOn) { stage.setAttribute('inert', ''); inertOn = true; }
      } else if (inertOn) {
        stage.removeAttribute('inert'); inertOn = false;
      }
    }

    function shouldEnable() {
      if (reduce && reduce.matches) return false;            /* prefers-reduced-motion */
      if (stage.getAttribute('data-sky-mode') !== 'intro') return false; /* scene = normal scroll */
      var sh = stage.offsetHeight || 0;
      var vh = window.innerHeight || document.documentElement.clientHeight || 0;
      if (sh <= 0 || vh <= 0) return false;
      if (sh > vh * 1.09) return false;                      /* hero taller than viewport */
      return true;
    }

    function disable() {
      if (!enabled) return;
      enabled = false;
      resetVisuals();
      runway.classList.remove('fl-on');
      if (autoSec) autoSec.style.removeProperty('--flight-offset');
      lastP = -1;
      dirty = true;
    }

    function evaluate() {
      if (shouldEnable()) {
        if (!enabled) {
          runway.classList.add('fl-on');
          enabled = true;
        }
        measure();
        dirty = true;
        lastP = -1;
        render();
      } else {
        disable();
      }
    }

    function scheduleRefresh() {
      if (refreshRaf) return;
      refreshRaf = window.requestAnimationFrame(function () {
        refreshRaf = 0;
        evaluate();
      });
    }

    // Tab from the cover must expose the first case before focusing its links.
    if (autoSec) autoSec.addEventListener('focusin', function () {
      if (enabled && lastP < .96) autoSec.scrollIntoView({block:'start',behavior:'instant'});
    });
    function onScroll() {
      if (!enabled || raf) return;
      raf = window.requestAnimationFrame(function () {
        raf = 0;
        if (enabled) render();
      });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', scheduleRefresh, { passive: true });
    window.addEventListener('orientationchange', scheduleRefresh, { passive: true });
    window.addEventListener('load', scheduleRefresh);
    window.addEventListener('pageshow', scheduleRefresh);
    window.addEventListener('hashchange', scheduleRefresh);

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(scheduleRefresh);
      ro.observe(stage);
      ro.observe(bg);
    }
    if (window.MutationObserver) {
      var mo = new MutationObserver(scheduleRefresh);
      mo.observe(stage, { attributes: true, attributeFilter: ['data-sky-mode'] });
    }
    if (reduce) {
      if (reduce.addEventListener) reduce.addEventListener('change', scheduleRefresh);
      else if (reduce.addListener) reduce.addListener(scheduleRefresh);
    }

    /* While the hero is flying away (p > .05) stage.js must not react to
       carousel arrow keys: the hero is not what the visitor is looking at. */
    window.addEventListener('keydown', function (e) {
      if (!enabled || lastP <= 0.05) return;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    evaluate();
    /* stage.js places .lens in its own init; re-measure once fonts/layout settle */
    scheduleRefresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
