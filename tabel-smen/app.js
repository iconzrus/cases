(function () {
  'use strict';

  var DAYS = [
    { date: '2026-12-14', short: 'Пн', num: '14', full: 'понедельник, 14 декабря' },
    { date: '2026-12-15', short: 'Вт', num: '15', full: 'вторник, 15 декабря' },
    { date: '2026-12-16', short: 'Ср', num: '16', full: 'среда, 16 декабря' },
    { date: '2026-12-17', short: 'Чт', num: '17', full: 'четверг, 17 декабря' },
    { date: '2026-12-18', short: 'Пт', num: '18', full: 'пятница, 18 декабря' },
    { date: '2026-12-19', short: 'Сб', num: '19', full: 'суббота, 19 декабря' },
    { date: '2026-12-20', short: 'Вс', num: '20', full: 'воскресенье, 20 декабря' }
  ];

  var T = window.Tabel;
  var $ = function (id) { return document.getElementById(id); };
  var state = T ? T.seed() : [];
  var filterIssues = false;
  var editIndex = -1;
  var draft = null;
  var lastFocus = null;
  var toastTimer = 0;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var rubFmt = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  function money(n) { return rubFmt.format(Number(n) || 0) + '\u00a0₽'; }
  function hm(m) {
    m = Math.max(0, Math.round(Number(m) || 0));
    var h = Math.floor(m / 60), r = m % 60;
    return r ? h + '\u00a0ч ' + r + '\u00a0мин' : h + '\u00a0ч';
  }
  function hdec(m) {
    m = Number(m) || 0;
    return m > 0 ? (m / 60).toFixed(1).replace('.', ',') + '\u00a0ч' : '0\u00a0ч';
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtMin(m) {
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }
  function toMin(t) {
    if (!t) return null;
    var p = String(t).split(':');
    if (p.length < 2) return null;
    var h = Number(p[0]), m = Number(p[1]);
    if (!isFinite(h) || !isFinite(m)) return null;
    if (h === 24 && m === 0) return 1440;
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  }
  function dayByDate(d) {
    for (var i = 0; i < DAYS.length; i++) if (DAYS[i].date === d) return DAYS[i];
    return { date: d, short: d, num: '', full: d };
  }
  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }
  function initials(name) {
    return String(name || '').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
  }
  function planMins(s) {
    var a = toMin(s.planStart), b = toMin(s.planEnd);
    if (a == null || b == null) return 0;
    var d = b - a;
    if (d <= 0) d += 1440;
    var bm = Number(s.breakMin) || 0;
    if (toMin(s.breakStart) != null && bm > 0) d -= bm;
    return Math.max(0, d);
  }
  function isNight(s) {
    var a = toMin(s.planStart), b = toMin(s.planEnd);
    return !!s.next || (a != null && b != null && b <= a);
  }
  function rangeText(start, end, next) {
    return (start || '—') + '–' + (end || '—') + (next ? ' (+1 дн.)' : '');
  }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3000);
  }

  function renderStats(res) {
    $('total').textContent = money(res.pay);
    $('totalSub').textContent = 'принято смен: ' + res.approved + ' · спорных: ' + res.issues;
    $('hoursTotal').textContent = hm(res.minutes);
    var plan = 0;
    state.forEach(function (s) { plan += planMins(s); });
    $('planTotal').textContent = 'фактически · по графику ' + hm(plan);
    var card = $('stateCard');
    card.classList.toggle('alert', res.issues > 0);
    card.classList.toggle('ok', res.issues === 0);
    if (res.issues > 0) {
      $('issueValue').textContent = res.issues + ' ' + plural(res.issues, 'спорная смена', 'спорные смены', 'спорных смен');
      $('issueSub').textContent = 'не входят в итог, пока не исправлены';
    } else {
      $('issueValue').textContent = 'Спорных нет';
      $('issueSub').textContent = 'все смены корректны и подтверждены';
    }
  }

  function renderIssuesBtn(res) {
    var btn = $('issues');
    if (res.issues === 0 && filterIssues) filterIssues = false;
    btn.textContent = 'Спорные · ' + res.issues;
    btn.setAttribute('aria-pressed', filterIssues ? 'true' : 'false');
    btn.classList.toggle('alert', res.issues > 0);
    btn.disabled = res.issues === 0;
    btn.title = res.issues ? 'Показать только спорные смены' : 'Спорных смен нет';
  }

  function cellHTML(s, r, idx, day) {
    var bad = !r.ok;
    var night = isNight(s);
    var moon = night ? '<span class="moon" aria-hidden="true">☾</span>' : '';
    var start = s.start || '—', end = s.end || '—';
    var planDiff = s.planStart !== s.start || s.planEnd !== s.end || !!s.next !== (s.planEnd <= s.planStart);
    var planLine = '';
    if (planDiff && (s.planStart || s.planEnd)) {
      planLine = '<span class="c-plan">план ' + esc(s.planStart || '—') + '–' + esc(s.planEnd || '—') + '</span>';
    }
    var cls = 'cell ' + (bad ? 'bad' : 'ok') + (night ? ' night' : '');
    var who = s.name + ', ' + day.short + ' ' + day.num;
    if (bad) {
      return '<button type="button" class="' + cls + '" data-shift="' + esc(s.id) + '" data-idx="' + idx + '"' +
        ' aria-haspopup="dialog" aria-label="' + esc(who + ': ' + start + '–' + end + ', спорная: ' + r.reason) + '">' +
        '<span class="c-date">' + day.short + ' ' + day.num + '</span>' +
        '<span class="c-main">' + moon + esc(start) + '–' + esc(end) + '</span>' +
        '<span class="c-flag">Спорная: ' + esc(r.reason) + '</span>' + planLine + '</button>';
    }
    return '<button type="button" class="' + cls + '" data-shift="' + esc(s.id) + '" data-idx="' + idx + '"' +
      ' aria-haspopup="dialog" aria-label="' + esc(who + ': ' + start + '–' + end) + ', ' + hdec(r.minutes) + ', ' + money(r.pay) + '">' +
      '<span class="c-date">' + day.short + ' ' + day.num + '</span>' +
      '<span class="c-main">' + moon + esc(start) + '–' + esc(end) + '</span>' +
      '<span class="c-meta">' + hdec(r.minutes) + ' · ' + money(r.pay) + '</span>' + planLine + '</button>';
  }

  function renderGrid(res) {
    var emps = [], byEmp = {};
    state.forEach(function (s, i) {
      if (!byEmp[s.name]) {
        byEmp[s.name] = { name: s.name, role: s.role, cells: {} };
        emps.push(byEmp[s.name]);
      }
      byEmp[s.name].cells[s.date] = { s: s, r: res.rows[i], i: i };
    });

    var dayTot = {};
    DAYS.forEach(function (d) { dayTot[d.date] = 0; });
    var html = '<div class="grid-head" aria-hidden="true"><span class="h-emp">Сотрудник</span>' +
      DAYS.map(function (d) { return '<span>' + d.short + ' ' + d.num + '</span>'; }).join('') +
      '<span class="h-total">За неделю</span></div>';
    var shown = 0;

    emps.forEach(function (emp) {
      var min = 0, pay = 0, hasIssue = false;
      DAYS.forEach(function (d) {
        var c = emp.cells[d.date];
        if (!c) return;
        if (c.r.ok) { min += c.r.minutes; pay += c.r.pay; dayTot[d.date] += c.r.minutes; }
        else hasIssue = true;
      });
      if (filterIssues && !hasIssue) return;

      var cells = '';
      DAYS.forEach(function (d) {
        var c = emp.cells[d.date];
        if (!c) {
          if (!filterIssues) cells += '<div class="cell empty" aria-hidden="true"><span class="c-date">' + d.short + ' ' + d.num + '</span><span class="c-main">Выходной</span></div>';
          else cells += '<div class="cell ghost" aria-hidden="true"></div>';
          return;
        }
        if (filterIssues && c.r.ok) { cells += '<div class="cell ghost" aria-hidden="true"></div>'; return; }
        cells += cellHTML(c.s, c.r, c.i, d);
      });

      shown++;
      html += '<div class="emp-row">' +
        '<div class="emp-name"><span class="ava" aria-hidden="true">' + esc(initials(emp.name)) + '</span>' +
        '<div><b>' + esc(emp.name) + '</b><small>' + esc(emp.role) + '</small></div></div>' +
        '<div class="cells">' + cells + '</div>' +
        '<div class="emp-total"><b>' + hm(min) + '</b><span>' + money(pay) + '</span></div>' +
        '</div>';
    });

    if (!shown) {
      html = '<div class="no-issues">Спорных смен нет — вся неделя корректна.</div>';
    } else if (!filterIssues) {
      html += '<div class="day-row"><div class="d-label">Итого за день</div>' +
        DAYS.map(function (d) {
          return '<div class="d-sum">' + (dayTot[d.date] > 0 ? hm(dayTot[d.date]) : '—') + '</div>';
        }).join('') +
        '<div class="d-total">' + money(res.pay) + '</div></div>';
    }

    $('grid').innerHTML = html;
    var note = $('viewNote');
    if (filterIssues) {
      note.hidden = false;
      note.textContent = 'Фильтр: показаны только спорные смены (' + res.issues + '). Нажмите «Спорные» ещё раз, чтобы вернуть всю неделю.';
    } else {
      note.hidden = true;
      note.textContent = '';
    }
  }

  function render() {
    var res = T.calc(state);
    renderStats(res);
    renderIssuesBtn(res);
    renderGrid(res);
  }

  /* ---------- detail panel ---------- */

  function scaleModel(ds) {
    var st = toMin(ds.start), en = toMin(ds.end);
    if (st == null || en == null) return null;
    var endAbs = en + (ds.next ? 1440 : 0);
    if (endAbs <= st) return null;
    var b0 = null, b1 = null;
    var bs = toMin(ds.breakStart), bm = Number(ds.breakMin) || 0;
    if (bs != null && bm > 0) {
      var x = bs;
      if (x < st) x += 1440;
      b0 = x;
      b1 = x + bm;
    }
    return { st: st, endAbs: endAbs, b0: b0, b1: b1, cross: st < 1440 && endAbs > 1440 };
  }

  function buildScale(ds) {
    var m = scaleModel(ds);
    if (!m) {
      return {
        scaleHTML: '<div class="scale-empty">Шкала появится, когда приход и уход образуют корректный интервал.</div>',
        legendHTML: ''
      };
    }
    var total = m.endAbs - m.st;
    var parts = [], before = 0, after = 0, brk = 0;
    function pct(x) { return ((x - m.st) / total * 100).toFixed(3); }
    function segHTML(a, b, cls, label) {
      var w = (b - a) / total * 100;
      if (w <= 0.01) return '';
      return '<span class="seg ' + cls + '" style="left:' + pct(a) + '%;width:' + w.toFixed(3) + '%">' +
        (label && w >= 12 ? esc(label) : '') + '</span>';
    }
    function pushWork(a, b) {
      if (b <= a) return;
      if (b <= 1440) { before += b - a; parts.push(segHTML(a, b, 'before', '')); return; }
      if (a >= 1440) { after += b - a; parts.push(segHTML(a, b, 'after', '')); return; }
      before += 1440 - a; after += b - 1440;
      parts.push(segHTML(a, 1440, 'before', ''));
      parts.push(segHTML(1440, b, 'after', ''));
    }
    function pushBreak(a, b) {
      if (b <= a) return;
      if (b <= 1440) { parts.push(segHTML(a, b, 'brk', 'перерыв')); return; }
      if (a >= 1440) { parts.push(segHTML(a, b, 'brk after-brk', 'перерыв')); return; }
      parts.push(segHTML(a, 1440, 'brk', 'перерыв'));
      parts.push(segHTML(1440, b, 'brk after-brk', ''));
    }
    var cur = m.st;
    if (m.b0 != null && m.b0 < m.endAbs && m.b1 > m.st) {
      var b0 = Math.max(m.st, m.b0), b1 = Math.min(m.endAbs, m.b1);
      pushWork(cur, b0);
      pushBreak(b0, b1);
      brk = b1 - b0;
      cur = b1;
    }
    pushWork(cur, m.endAbs);

    var mid = m.cross ? '<span class="mid" style="left:' + pct(1440) + '%"><span>00:00</span></span>' : '';
    var track = '<div class="track" role="img" aria-label="Шкала смены: с ' + fmtMin(m.st) + ' до ' + fmtMin(m.endAbs) + '">' +
      parts.join('') + mid + '</div>' +
      '<div class="ticks"><span class="t-start">' + fmtMin(m.st) + '</span>' +
      '<span class="t-end">' + fmtMin(m.endAbs) + (m.cross ? ' (+1 дн.)' : '') + '</span></div>';
    var legend = '';
    if (after > 0) {
      legend += '<span><i class="l-before"></i>до 00:00 — ' + before + ' мин</span>';
      legend += '<span><i class="l-after"></i>после 00:00 — ' + after + ' мин</span>';
    } else {
      legend += '<span><i class="l-before"></i>в смене — ' + before + ' мин</span>';
    }
    if (brk > 0) legend += '<span><i class="l-brk"></i>перерыв — ' + brk + ' мин</span>';
    return { scaleHTML: track, legendHTML: legend };
  }

  function openPanel(idx) {
    var s = state[idx];
    if (!s) return;
    editIndex = idx;
    draft = {
      start: s.start || '',
      end: s.end || '',
      next: !!s.next,
      breakStart: s.breakStart || '',
      breakMin: Number(s.breakMin) || 0
    };
    $('start').value = draft.start;
    $('end').value = draft.end;
    $('breakStart').value = draft.breakStart;
    $('breakMin').value = String(draft.breakMin);
    $('next').checked = draft.next;
    $('panelTitle').textContent = s.name;
    $('panelRole').textContent = s.role + ' · ставка ' + money(s.rate) + '/ч';
    lastFocus = document.activeElement;
    $('overlay').hidden = false;
    $('panel').hidden = false;
    document.body.classList.add('modal-open');
    updatePanelPreview();
    var first = !draft.start ? $('start') : (!draft.end ? $('end') : $('start'));
    if (first && first.focus) first.focus();
  }

  function closePanel() {
    editIndex = -1;
    draft = null;
    $('panel').hidden = true;
    $('overlay').hidden = true;
    document.body.classList.remove('modal-open');
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* ignore */ } }
  }

  function readDraft() {
    if (!draft) return;
    draft.start = $('start').value;
    draft.end = $('end').value;
    draft.breakStart = $('breakStart').value;
    var bm = $('breakMin').value;
    var n = bm === '' ? 0 : Number(bm);
    draft.breakMin = isFinite(n) ? n : 0;
    draft.next = $('next').checked;
  }

  function buildDraftShift() {
    var base = state[editIndex];
    return Object.assign({}, base, {
      start: draft.start,
      end: draft.end,
      next: !!draft.next,
      breakStart: draft.breakStart,
      breakMin: draft.breakMin
    });
  }

  function validateDraft() {
    var arr = state.map(function (s, i) { return i === editIndex ? buildDraftShift() : s; });
    var res = T.calc(arr);
    return { row: res.rows[editIndex], res: res };
  }

  function updatePanelPreview() {
    if (editIndex < 0 || !draft) return;
    var base = state[editIndex];
    var ds = buildDraftShift();
    var row = validateDraft().row;
    var ok = !!row.ok;
    var day = dayByDate(base.date);

    var eyebrow = $('panelDate');
    eyebrow.textContent = (ok ? 'Смена · ' : 'Спорная смена · ') + day.full;
    eyebrow.classList.toggle('bad', !ok);

    var planNext = !!(base.planStart && base.planEnd && base.planEnd <= base.planStart);
    var plan = rangeText(base.planStart, base.planEnd, planNext);
    if (base.breakStart && Number(base.breakMin) > 0) plan += ' · перерыв ' + base.breakStart + ', ' + base.breakMin + ' мин';
    $('planText').textContent = plan;

    var fact = rangeText(ds.start, ds.end, ds.next);
    if (ds.breakStart && Number(ds.breakMin) > 0) fact += ' · перерыв с ' + ds.breakStart + ', ' + ds.breakMin + ' мин';
    else if (Number(ds.breakMin) > 0) fact += ' · перерыв ' + ds.breakMin + ' мин';
    $('factText').textContent = fact;

    var sc = buildScale(ds);
    $('scale').innerHTML = sc.scaleHTML;
    $('legend').innerHTML = sc.legendHTML;

    var box = $('calcBox');
    if (ok) {
      var bm = Number(ds.breakMin) || 0;
      var items = '';
      items += '<li><span>Отработано</span><b>' + row.minutes + ' мин (' + hdec(row.minutes) + ')</b></li>';
      if (row.after > 0) {
        items += '<li><span>До 00:00</span><b>' + row.before + ' мин</b></li>';
        items += '<li><span>После 00:00</span><b>' + row.after + ' мин</b></li>';
      } else {
        items += '<li><span>До полуночи</span><b>' + row.before + ' мин</b></li>';
      }
      if (bm > 0) items += '<li><span>Перерыв вычтен</span><b>− ' + bm + ' мин' + (ds.breakStart ? ' (с ' + esc(ds.breakStart) + ')' : '') + '</b></li>';
      else items += '<li><span>Перерыв</span><b>не вычитался</b></li>';
      items += '<li><span>Ставка</span><b>' + money(base.rate) + '/ч</b></li>';
      box.innerHTML = '<div class="calc-main">' + row.minutes + ' мин × ' + money(base.rate) + '/ч = ' + money(row.pay) + '</div>' +
        '<ul class="calc-list">' + items + '</ul>' +
        '<p class="calc-note">Округление до копейки за каждую смену · вся смена относится к неделе по дате начала (' + day.short + ', ' + day.num + ' декабря).</p>';
    } else {
      box.innerHTML = '<div class="calc-bad">Смена не входит в итог: ' + esc(row.reason || 'проверьте отметки') +
        '. Исправьте поля ниже — шкала и расчёт обновятся сразу.</div>';
    }

    var err = $('err');
    if (ok) {
      err.className = 'err ok';
      err.textContent = 'Проверка пройдена: смена корректна, её можно сохранить.';
    } else {
      err.className = 'err';
      err.textContent = row.reason || 'Смена заполнена с ошибкой.';
    }
    $('save').disabled = !ok;
  }

  function saveDraft() {
    if (editIndex < 0) return;
    readDraft();
    var v = validateDraft();
    if (!v.row.ok) { updatePanelPreview(); return; }
    var next = buildDraftShift();
    state = state.map(function (s, i) { return i === editIndex ? next : s; });
    closePanel();
    render();
    toast('Смена сохранена. Изменения живут в памяти до перезагрузки страницы.');
  }

  function exportCSV() {
    var text = T.csv(state);
    var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'tabel-smen_14-20.12.2026.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    toast('CSV сохранён: все смены, статусы и причины. Спорные — без оплаты.');
  }

  function init() {
    if (!T) {
      $('grid').innerHTML = '<div class="no-issues">Не загружен расчётный модуль табеля.</div>';
      return;
    }
    $('grid').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button.cell[data-idx]') : null;
      if (b) openPanel(Number(b.getAttribute('data-idx')));
    });
    $('issues').addEventListener('click', function () {
      if (this.disabled) return;
      filterIssues = !filterIssues;
      render();
    });
    $('reset').addEventListener('click', function () {
      if (editIndex >= 0) closePanel();
      state = T.seed();
      filterIssues = false;
      render();
      toast('Возвращён исходный образец недели.');
    });
    $('export').addEventListener('click', exportCSV);
    ['start', 'end', 'breakStart', 'breakMin'].forEach(function (id) {
      $(id).addEventListener('input', function () { readDraft(); updatePanelPreview(); });
      $(id).addEventListener('change', function () { readDraft(); updatePanelPreview(); });
    });
    $('next').addEventListener('change', function () { readDraft(); updatePanelPreview(); });
    $('save').addEventListener('click', saveDraft);
    $('cancel').addEventListener('click', closePanel);
    $('close').addEventListener('click', closePanel);
    $('overlay').addEventListener('click', closePanel);
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && editIndex >= 0) {
        e.preventDefault();
        closePanel();
      }
    });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
