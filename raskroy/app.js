/* ЛИСТ — интерфейс расчёта партии табличек. Расчёт и PDF — в window.Cut (engine.js). */
(function () {
  'use strict';

  var SHEET_AREA = 3000 * 1500;
  var MARGIN = 10;
  var GAP = 5;
  var DEFAULTS = { w: 600, h: 400, qty: 50, material: 'composite', rotate: true };
  var C = {
    ink: '#23262b', muted: '#676c74', blue: '#1846ac', blueTxt: '#123a8c',
    blueSoft: '#e3ecfb', orangeTxt: '#96500a', hatch: '#fdf0e1', hatchLine: '#eba75c'
  };

  function $(id) { return document.getElementById(id); }

  var el = {
    w: $('w'), h: $('h'), qty: $('qty'), material: $('material'), rotate: $('rotate'),
    last: $('last'), reset: $('reset'), error: $('error'),
    total: $('total'), unit: $('unit'),
    bMaterial: $('b-material'), bRate: $('b-rate'),
    bSheets: $('b-sheets'), bSheetsSub: $('b-sheets-sub'),
    bCut: $('b-cut'), bCutSub: $('b-cut-sub'), bSetup: $('b-setup'),
    cmpNote: $('cmp-note'),
    schemeSub: $('scheme-sub'), drawing: $('drawing'),
    summary: document.querySelector('.summary'),
    download: $('download'), preview: $('preview'),
    dialog: $('preview-dialog'), dialogBody: $('preview-body'),
    previewClose: $('preview-close'), downloadDialog: $('download-dialog')
  };

  var nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
  var nf2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function fmt(v) { return nf.format(v); }
  function money(v) { return nf.format(v) + ' ₽'; }
  function fmtArea(v) { return nf2.format(v) + ' м²'; }
  function fx(v) { return Math.round(v * 100) / 100; }
  function r2(v) { return Math.round(v * 100) / 100; }

  function plural(n, one, few, many) {
    var n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
    return many;
  }

  function toNumber(v) {
    var t = String(v).trim().replace(',', '.');
    if (t === '') return NaN;
    return Number(t);
  }

  var state = { result: null, filled: 0, sheetNo: 1, sheets: 0, resizeRaf: 0 };

  /* ---------- Ошибки и блокировка действий ---------- */

  function setActionsEnabled(on) {
    el.download.disabled = !on;
    el.preview.disabled = !on;
    el.downloadDialog.disabled = !on;
  }

  function showError(message) {
    state.result = null;
    state.filled = 0;
    el.error.textContent = message || 'Не удалось выполнить расчёт.';
    el.error.hidden = false;
    el.summary.classList.add('is-invalid');
    el.total.textContent = '—';
    el.unit.textContent = '—';
    [el.bMaterial, el.bRate, el.bSheets, el.bSheetsSub, el.bCut, el.bCutSub, el.bSetup]
      .forEach(function (node) { node.textContent = '—'; });
    ['normal', 'turned'].forEach(function (key) {
      $('cmp-' + key + '-cap').textContent = '—';
      $('cmp-' + key + '-grid').textContent = '';
      $('cmp-' + key + '-cost').textContent = '';
      $('cmp-' + key).classList.remove('is-chosen', 'is-dim');
      $('cmp-' + key + '-badge').style.display = 'none';
    });
    el.cmpNote.textContent = 'Исправьте параметры, чтобы увидеть раскладку и стоимость.';
    el.schemeSub.textContent = 'Схема недоступна';
    el.drawing.innerHTML = '<div class="drawing-empty">Проверьте параметры партии</div>';
    el.drawing.setAttribute('aria-label', 'Схема недоступна: проверьте параметры партии');
    setActionsEnabled(false);
    if (el.dialog.open) el.dialog.close();
  }

  /* ---------- Сравнение ориентаций ---------- */

  function altPlan(capacity, res) {
    if (!capacity) return null;
    var sheets = Math.ceil(res.qty / capacity);
    var total = r2(sheets * res.sheetRate + res.cutCost + res.setup);
    return { sheets: sheets, total: total };
  }

  function fillCompareCard(key, plan, res, chosen, dim) {
    var card = $('cmp-' + key);
    var badge = $('cmp-' + key + '-badge');
    var capEl = $('cmp-' + key + '-cap');
    var gridEl = $('cmp-' + key + '-grid');
    var costEl = $('cmp-' + key + '-cost');
    card.classList.toggle('is-chosen', chosen);
    card.classList.toggle('is-dim', dim && !chosen);
    badge.style.display = chosen ? '' : 'none';
    if (!plan) {
      capEl.textContent = '—';
      gridEl.textContent = '';
      costEl.textContent = '';
      return;
    }
    gridEl.textContent = plan.cols + ' × ' + plan.rows;
    if (!plan.capacity) {
      capEl.textContent = 'не помещается';
      costEl.textContent = 'Деталь больше листа';
      return;
    }
    capEl.textContent = plan.capacity + ' шт/лист';
    var alt = altPlan(plan.capacity, res);
    costEl.textContent = alt.sheets + ' ' + plural(alt.sheets, 'лист', 'листа', 'листов') + ' · ' + money(alt.total);
  }

  function compareNote(res) {
    var n = res.normal.capacity, t = res.turned.capacity;
    var tail = ' Сравниваются две регулярные сетки, это не математический оптимум.';
    if (!res.rotate) {
      if (t > n) return 'Поворот выключен: применена раскладка без поворота. Если его разрешить — ' + t + ' мест на листе вместо ' + n + '.' + tail;
      return 'Поворот выключен: применена раскладка без поворота.' + tail;
    }
    if (t > n && n > 0) return 'Выбрана раскладка с поворотом: ' + t + ' мест на листе вместо ' + n + '.' + tail;
    if (t > n) return 'Без поворота деталь не помещается, выбрана раскладка с поворотом: ' + t + ' мест на листе.' + tail;
    if (n > t && t > 0) return 'Выбрана раскладка без поворота: ' + n + ' мест на листе против ' + t + ' с поворотом.' + tail;
    if (n > t) return 'С поворотом деталь не помещается, выбрана раскладка без поворота: ' + n + ' мест на листе.' + tail;
    return 'Обе раскладки дают одинаковый результат: ' + n + ' ' + plural(n, 'место', 'места', 'мест') + ' на листе. При равенстве выбирается вариант без поворота.' + tail;
  }

  function renderCompare(res) {
    var chosen = res.rotated ? 'turned' : 'normal';
    fillCompareCard('normal', res.normal, res, chosen === 'normal', false);
    fillCompareCard('turned', res.turned, res, chosen === 'turned', !res.rotate);
    el.cmpNote.textContent = compareNote(res);
  }

  /* ---------- Итог и разбивка ---------- */

  function render(res) {
    state.result = res;
    el.error.hidden = true;
    el.error.textContent = '';
    el.summary.classList.remove('is-invalid');
    setActionsEnabled(true);

    el.total.textContent = money(res.total);
    el.unit.textContent = fmt(res.unit);

    el.bMaterial.textContent = res.name;
    el.bRate.textContent = money(res.sheetRate) + '/лист · ' + fmt(res.cutRate) + ' ₽/м';
    el.bSheets.textContent = money(res.sheetCost);
    el.bSheetsSub.textContent = res.sheets + ' ' + plural(res.sheets, 'лист', 'листа', 'листов') + ' × ' + money(res.sheetRate);
    el.bCut.textContent = money(res.cutCost);
    el.bCutSub.textContent = fmt(res.meters) + ' м × ' + fmt(res.cutRate) + ' ₽/м';
    el.bSetup.textContent = money(res.setup);

    renderCompare(res);
    renderScheme(res);
  }

  /* ---------- Схема раскроя (SVG на лету, координаты в пикселях контейнера) ---------- */

  function renderScheme(res) {
    var sheets = res.sheets;
    var last = !!el.last.checked;
    var sheetNo = last ? sheets : 1;
    var filled = last ? res.qty - (sheets - 1) * res.capacity : Math.min(res.qty, res.capacity);
    if (!(filled >= 1)) filled = 1;
    state.filled = filled;
    state.sheetNo = sheetNo;
    state.sheets = sheets;
    el.schemeSub.textContent = 'Лист ' + sheetNo + ' из ' + sheets + ' · ' + filled + ' ' +
      plural(filled, 'деталь', 'детали', 'деталей') +
      ' · сетка ' + res.cols + ' × ' + res.rows + (res.rotated ? ' с поворотом' : ' без поворота');
    renderDiagram(res, filled, sheetNo, sheets);
  }

  function renderDiagram(res, filled, sheetNo, sheets) {
    var W = Math.round(el.drawing.clientWidth) || 640;
    var H = Math.round(el.drawing.clientHeight) || Math.round(W * 0.56);
    if (W < 200) W = 200;
    if (H < 140) H = 140;
    var narrow = W < 620;
    var padL = narrow ? 34 : 48, padT = narrow ? 30 : 42;
    var padR = narrow ? 6 : 10, padB = narrow ? 28 : 40;
    var fs = narrow ? 10.5 : 12;
    var availW = W - padL - padR, availH = H - padT - padB;
    var k = Math.min(availW / 3000, availH / 1500);
    if (!(k > 0)) return;
    var sw = 3000 * k, sh = 1500 * k;
    var ox = padL + (availW - sw) / 2, oy = padT + (availH - sh) / 2;

    var rotated = !!res.rotated;
    var cellW = rotated ? res.h : res.w;
    var cellH = rotated ? res.w : res.h;
    var cols = res.cols, rows = res.rows;
    var cw = cellW * k, ch = cellH * k;

    var parts = [], labels = [];
    var showLabels = cw >= 56 && ch >= 22;
    var partText = res.w + '×' + res.h;
    for (var i = 0; i < filled; i++) {
      var c = i % cols, r = (i - c) / cols;
      var px = ox + (MARGIN + c * (cellW + GAP)) * k;
      var py = oy + (MARGIN + r * (cellH + GAP)) * k;
      parts.push('<rect x="' + fx(px) + '" y="' + fx(py) + '" width="' + fx(cw) + '" height="' + fx(ch) + '" rx="' + fx(Math.min(1.6, cw * 0.1)) + '"/>');
      if (showLabels) {
        labels.push('<text x="' + fx(px + cw / 2) + '" y="' + fx(py + ch / 2) + '" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="600" fill="' + C.blueTxt + '">' + partText + '</text>');
      }
    }

    /* Остаток: деталь, не вошедшая в лист, и всё, что вне сетки */
    var restArea = (SHEET_AREA - filled * res.w * res.h) / 1e6;
    var remLabel = 'Остаток ' + fmtArea(restArea);
    var cands = [];
    if (cols > 0) {
      var rx = MARGIN + cols * (cellW + GAP);
      cands.push({ x: rx, y: MARGIN, w: 2990 - rx, h: 1480 });
    }
    if (rows > 0) {
      var by = MARGIN + rows * (cellH + GAP);
      cands.push({ x: MARGIN, y: by, w: 2980, h: 1490 - by });
    }
    if (cols > 0 && rows > 0 && filled < cols * rows) {
      var sr = Math.floor(filled / cols), sc = filled % cols;
      var ux = MARGIN + sc * (cellW + GAP);
      var uy = MARGIN + sr * (cellH + GAP);
      cands.push({
        x: ux, y: uy,
        w: MARGIN + cols * (cellW + GAP) - GAP - ux,
        h: MARGIN + rows * (cellH + GAP) - GAP - uy
      });
    }
    var remFs = narrow ? 10 : 11;
    var needW = remLabel.length * remFs * 0.6 + 12;
    var best = null;
    cands.forEach(function (cnd) {
      if (cnd.w <= 0 || cnd.h <= 0) return;
      var pw = cnd.w * k, ph = cnd.h * k;
      if (pw < needW || ph < remFs + 10) return;
      if (!best || pw * ph > best.area) {
        best = { area: pw * ph, x: ox + cnd.x * k, y: oy + cnd.y * k, w: pw, h: ph };
      }
    });
    var remSvg = '';
    if (best) {
      remSvg = '<text x="' + fx(best.x + best.w / 2) + '" y="' + fx(best.y + best.h / 2) +
        '" text-anchor="middle" dominant-baseline="central" font-size="' + remFs + '" font-weight="600" fill="' + C.orangeTxt +
        '" paint-order="stroke" stroke="#fff8ee" stroke-width="3.5" stroke-linejoin="round">' + remLabel + '</text>';
    }

    /* Размерные линии и выноска поля */
    function seg(x1, y1, x2, y2) {
      return '<line x1="' + fx(x1) + '" y1="' + fx(y1) + '" x2="' + fx(x2) + '" y2="' + fx(y2) + '" stroke="' + C.muted + '" stroke-width="1"/>';
    }
    function slash(x, y) {
      return '<line x1="' + fx(x - 3.5) + '" y1="' + fx(y + 3.5) + '" x2="' + fx(x + 3.5) + '" y2="' + fx(y - 3.5) + '" stroke="' + C.ink + '" stroke-width="1.2"/>';
    }
    var dimY = oy - 13;
    var dimX = ox - 13;
    var midY = oy + sh / 2;
    var dimsSvg =
      seg(ox, oy - 3, ox, dimY - 4) + seg(ox + sw, oy - 3, ox + sw, dimY - 4) +
      seg(ox, dimY, ox + sw, dimY) + slash(ox, dimY) + slash(ox + sw, dimY) +
      '<text x="' + fx(ox + sw / 2) + '" y="' + fx(dimY - 6) + '" text-anchor="middle" font-size="' + fs + '" font-weight="600" fill="' + C.ink + '">3000 мм</text>' +
      seg(ox - 3, oy, dimX - 4, oy) + seg(ox - 3, oy + sh, dimX - 4, oy + sh) +
      seg(dimX, oy, dimX, oy + sh) + slash(dimX, oy) + slash(dimX, oy + sh) +
      '<text x="' + fx(dimX - 5) + '" y="' + fx(midY) + '" text-anchor="middle" font-size="' + fs + '" font-weight="600" fill="' + C.ink + '" transform="rotate(-90 ' + fx(dimX - 5) + ' ' + fx(midY) + ')">1500 мм</text>';

    var sb = oy + sh;
    var innerX = ox + MARGIN * k, innerY = sb - MARGIN * k;
    var calloutSvg =
      '<circle cx="' + fx(innerX) + '" cy="' + fx(innerY) + '" r="2" fill="' + C.blue + '"/>' +
      '<line x1="' + fx(innerX) + '" y1="' + fx(innerY) + '" x2="' + fx(ox + 4) + '" y2="' + fx(sb + 10) + '" stroke="' + C.blue + '" stroke-width="0.9" stroke-opacity="0.7"/>' +
      '<text x="' + fx(ox + 9) + '" y="' + fx(sb + (narrow ? 17 : 21)) + '" font-size="' + fx(fs - (narrow ? 0.5 : 1)) + '" fill="' + C.muted + '">' + (narrow ? 'поле 10 · зазор 5 мм' : 'поле 10 мм · зазор 5 мм') + '</text>';

    var ux0 = fx(ox + MARGIN * k), uy0 = fx(oy + MARGIN * k);
    var uw = fx((3000 - 2 * MARGIN) * k), uh = fx((1500 - 2 * MARGIN) * k);
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' +
        '<defs><pattern id="rem-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
          '<rect width="8" height="8" fill="' + C.hatch + '"/><line x1="0" y1="0" x2="0" y2="8" stroke="' + C.hatchLine + '" stroke-width="2" stroke-opacity="0.55"/>' +
        '</pattern></defs>' +
        '<rect x="' + fx(ox + 2) + '" y="' + fx(oy + 3) + '" width="' + fx(sw) + '" height="' + fx(sh) + '" fill="rgba(20,22,25,0.10)"/>' +
        '<rect x="' + fx(ox) + '" y="' + fx(oy) + '" width="' + fx(sw) + '" height="' + fx(sh) + '" fill="#ffffff"/>' +
        '<rect x="' + ux0 + '" y="' + uy0 + '" width="' + uw + '" height="' + uh + '" fill="url(#rem-hatch)"/>' +
        '<rect x="' + ux0 + '" y="' + uy0 + '" width="' + uw + '" height="' + uh + '" fill="none" stroke="' + C.blue + '" stroke-opacity="0.5" stroke-width="1" stroke-dasharray="5 4"/>' +
        '<g fill="' + C.blueSoft + '" stroke="' + C.blue + '" stroke-width="1.1">' + parts.join('') + '</g>' +
        labels.join('') + remSvg + dimsSvg +
        '<rect x="' + fx(ox) + '" y="' + fx(oy) + '" width="' + fx(sw) + '" height="' + fx(sh) + '" fill="none" stroke="' + C.ink + '" stroke-width="1.5"/>' +
        calloutSvg +
      '</svg>';

    el.drawing.innerHTML = svg;
    el.drawing.setAttribute('aria-label', 'Лист ' + sheetNo + ' из ' + sheets + ': ' + filled + ' деталей ' + res.w + ' на ' + res.h + ' мм, сетка ' + cols + ' на ' + rows + ', остаток ' + fmtArea(restArea));
  }

  /* ---------- Обновление и события ---------- */

  function readInput() {
    return {
      w: toNumber(el.w.value),
      h: toNumber(el.h.value),
      qty: toNumber(el.qty.value),
      material: el.material.value,
      rotate: !!el.rotate.checked
    };
  }

  function update() {
    if (!window.Cut || typeof window.Cut.calc !== 'function') {
      showError('Модуль расчёта не загружен. Обновите страницу.');
      return;
    }
    var res;
    try {
      res = window.Cut.calc(readInput());
    } catch (err) {
      showError(err && err.message ? err.message : 'Проверьте параметры партии.');
      return;
    }
    render(res);
  }

  function downloadPdf() {
    if (!state.result) return;
    if (!window.Cut || typeof window.Cut.download !== 'function') {
      showError('Скачивание PDF недоступно: модуль расчёта не загружен.');
      return;
    }
    try {
      window.Cut.download(state.result);
    } catch (err) {
      el.error.textContent = err && err.message ? err.message : 'Не удалось скачать PDF.';
      el.error.hidden = false;
    }
  }

  function openPreview() {
    if (!state.result) return;
    if (!window.Cut || typeof window.Cut.canvas !== 'function') {
      showError('Предпросмотр недоступен: модуль расчёта не загружен.');
      return;
    }
    var canvas;
    try {
      canvas = window.Cut.canvas(state.result);
    } catch (err) {
      el.error.textContent = err && err.message ? err.message : 'Не удалось построить смету.';
      el.error.hidden = false;
      return;
    }
    el.dialogBody.innerHTML = '';
    el.dialogBody.appendChild(canvas);
    if (typeof el.dialog.showModal === 'function') {
      if (!el.dialog.open) el.dialog.showModal();
    } else {
      el.dialog.setAttribute('open', '');
    }
    document.body.classList.add('dialog-open');
  }

  function closePreview() {
    if (typeof el.dialog.close === 'function' && el.dialog.open) el.dialog.close();
    else el.dialog.removeAttribute('open');
    document.body.classList.remove('dialog-open');
  }

  function scheduleResize() {
    if (state.resizeRaf) return;
    state.resizeRaf = requestAnimationFrame(function () {
      state.resizeRaf = 0;
      if (state.result && state.filled) {
        renderDiagram(state.result, state.filled, state.sheetNo, state.sheets);
      }
    });
  }

  [el.w, el.h, el.qty].forEach(function (input) {
    input.addEventListener('input', update);
    input.addEventListener('change', update);
  });
  el.material.addEventListener('change', update);
  el.rotate.addEventListener('change', update);
  el.last.addEventListener('change', function () {
    if (state.result) renderScheme(state.result);
  });
  el.reset.addEventListener('click', function () {
    el.w.value = DEFAULTS.w;
    el.h.value = DEFAULTS.h;
    el.qty.value = DEFAULTS.qty;
    el.material.value = DEFAULTS.material;
    el.rotate.checked = DEFAULTS.rotate;
    update();
  });
  el.download.addEventListener('click', downloadPdf);
  el.downloadDialog.addEventListener('click', downloadPdf);
  el.preview.addEventListener('click', openPreview);
  el.previewClose.addEventListener('click', closePreview);
  el.dialog.addEventListener('close', function () {
    document.body.classList.remove('dialog-open');
  });
  el.dialog.addEventListener('click', function (event) {
    if (event.target === el.dialog) closePreview();
  });

  if (window.ResizeObserver) {
    new ResizeObserver(scheduleResize).observe(el.drawing);
  }
  window.addEventListener('resize', scheduleResize);

  update();
})();
