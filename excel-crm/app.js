/* Мини-CRM «Контакт»: импорт Excel-базы в память вкладки.
 * Зависимость: excel.js (window.CRM.read / CRM.clean / CRM.initial).
 * Наружу для проверки: window.CRM.clean(rows), window.CRM.exportCSV(), window.CRM.csvCell(text).
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var state = {
    imported: false,
    fileName: '',
    rows: [],          // отобранные строки Excel: {row, name, phone, phoneText, email, note}
    rawByRow: {},      // строка Excel -> как было в файле (для списка «До»)
    clean: null,
    decisions: {},     // телефон -> 'merge' | 'split'
    seenKeys: {},
    skipped: 0
  };

  var VIEWS = {
    import: {
      eyebrow: 'Шаг 1 · импорт',
      title: 'База контактов из Excel',
      lead: 'Загрузите таблицу — CRM приведёт телефоны к одному виду, склеит безопасные дубли и покажет спорные пары отдельно.'
    },
    conflicts: {
      eyebrow: 'Шаг 2 · ручной разбор',
      title: 'Спорные пары',
      lead: 'Один телефон — разные имена. Автоматически такие записи не склеиваются: решение принимаете вы.'
    },
    registry: {
      eyebrow: 'Шаг 3 · реестр',
      title: 'Что лежит в мини-CRM',
      lead: 'Белая таблица записей с группами. У каждой записи видны номера строк Excel, из которых она собрана.'
    }
  };

  function fmtPhone(p) {
    if (!p) return '—';
    var d = p.replace(/\D/g, '');
    if (d.length === 11) return '+7 ' + d.slice(1, 4) + ' ' + d.slice(4, 7) + '-' + d.slice(7, 9) + '-' + d.slice(9, 11);
    return p;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function srcBadges(sources) {
    var cls = sources.length > 1 ? 'src src--many' : 'src';
    return '<span class="srcs">' + sources.map(function (n) {
      return '<span class="' + cls + '" title="Строка ' + n + ' в Excel">' + n + '</span>';
    }).join('') + '</span>';
  }

  // Записи с учётом ручных решений по спорным парам.
  function viewModel() {
    if (!state.clean) return { records: [], stats: { rows: 0, records: 0, lost: 0, pending: 0 } };
    var base = state.clean.records.map(function (r) {
      return { id: r.id, name: r.name, phone: r.phone, email: r.email, note: r.note,
        sources: r.sources.slice(), status: r.status, conflictPhone: r.status === 'conflict' ? r.phone : '' };
    });
    var byId = {};
    base.forEach(function (r) { byId[r.id] = r; });
    var out = [];
    var consumed = {};
    var pendingPhones = {};
    base.forEach(function (r) {
      if (consumed[r.id]) return;
      if (r.status === 'conflict') {
        var dec = state.decisions[r.conflictPhone];
        if (dec === 'merge') {
          var pair = state.clean.conflicts.filter(function (c) { return c.phone === r.conflictPhone; })[0];
          var other = null;
          if (pair && byId[pair.a] === r) other = byId[pair.b];
          if (pair && byId[pair.b] === r) other = byId[pair.a];
          if (other) {
            consumed[other.id] = true;
            var src = r.sources.concat(other.sources).sort(function (a, b) { return a - b; });
            out.push({ id: r.id, name: r.name + ' / ' + other.name, phone: r.phone,
              email: [r.email, other.email].filter(Boolean).join(' · '),
              note: [r.note, other.note].filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' · '),
              sources: src, status: 'manual' });
            return;
          }
        } else if (dec === 'split') {
          out.push({ id: r.id, name: r.name, phone: r.phone, email: r.email, note: r.note,
            sources: r.sources.slice(), status: 'split' });
          return;
        } else {
          pendingPhones[r.conflictPhone] = true;
        }
      }
      out.push(r);
    });
    var accounted = 0;
    out.forEach(function (r) { accounted += r.sources.length; });
    return {
      records: out,
      stats: {
        rows: state.clean.stats.rows,
        records: out.length,
        exact: state.clean.stats.exact,
        format: state.clean.stats.format,
        conflictPairs: state.clean.stats.conflicts,
        pending: Object.keys(pendingPhones).length,
        nophone: state.clean.stats.nophone,
        accounted: accounted,
        lost: state.clean.stats.rows - accounted
      }
    };
  }

  function statusLabel(st) {
    return { ok: 'с телефона', nophone: 'без телефона', conflict: 'ждёт решения',
      manual: 'объединено вручную', split: 'разные люди' }[st] || st;
  }

  function renderSide() {
    var vm = viewModel();
    var s = vm.stats;
    $('sideRows').textContent = String(s.rows || 0);
    $('sideRecords').textContent = String(s.records || 0);
    $('sideLost').textContent = String(s.lost || 0);
    $('sideFoot').textContent = state.imported
      ? 'Учтено строк: ' + s.accounted + ' из ' + s.rows + '. Потеряно: ' + s.lost + '.'
      : 'Загрузите файл, чтобы увидеть сверку.';
    var navC = $('navConflicts');
    navC.textContent = String(s.pending || 0);
    navC.classList.toggle('is-cleared', !s.pending);
    $('navRecords').textContent = String(s.records || 0);
    $('navImportMeta').textContent = state.imported ? 'готово' : 'шаг 1';
  }

function renderImport() {
    var vm = viewModel();
    var s = vm.stats;
    $('emptyState').hidden = state.imported;
    $('resultState').hidden = !state.imported;
    if (!state.imported) return;

    $('kpiRows').textContent = String(s.rows);
    $('kpiRecords').textContent = String(s.records);
    $('kpiConflicts').textContent = String(s.pending);
    $('kpiLost').textContent = String(s.lost);
    $('kpiRowsHint').textContent = 'файл ' + (state.fileName || '');
    $('kpiRecordsHint').textContent = s.records < s.rows ? 'склеено ' + (s.rows - s.records) + ' строк' : 'без склейки';
    $('kpiConflicts').parentNode.querySelector('.kpi__hint').textContent = s.pending ? 'решение вручную' : 'все разобраны';

    var chips = [];
    chips.push('<span class="chip chip--green">точных дублей <b>' + s.exact + '</b></span>');
    chips.push('<span class="chip">тот же номер в другом формате <b>' + s.format + '</b></span>');
    chips.push('<span class="chip ' + (s.pending || s.conflictPairs ? 'chip--amber' : '') + '">спорных пар <b>' + s.conflictPairs + '</b></span>');
    chips.push('<span class="chip chip--plain">без телефона <b>' + s.nophone + '</b></span>');
    if (state.skipped) chips.push('<span class="chip chip--plain">повтор файла: пропущено строк <b>' + state.skipped + '</b></span>');
    $('chips').innerHTML = chips.join('');

    var before = state.rows.slice().sort(function (a, b) { return a.row - b.row; });
    $('beforeCount').textContent = String(before.length);
    $('beforeList').innerHTML = before.map(function (r) {
      return '<li><span class="rn">стр. ' + r.row + '</span>' +
        '<span class="rname">' + esc(r.name) + '</span>' +
        '<span class="rphone">' + esc(fmtPhone(r.phone)) + '</span>' +
        '<span class="rnote">' + esc((r.email || '') + (r.note ? ' · ' + r.note : '')) + '</span></li>';
    }).join('');

    $('afterCount').textContent = String(vm.records.length);
    $('afterList').innerHTML = vm.records.map(function (r) {
      var cls = r.status === 'conflict' ? ' class="is-conflict"' : '';
      var mark = r.status === 'conflict' ? '<em class="rmark">спорная пара</em>' : (r.status === 'manual' ? '<em class="rmark">вручную</em>' : (r.status === 'nophone' ? '<em class="rmark rmark--gray">без телефона</em>' : ''));
      return '<li' + cls + '><span class="rn">← ' + r.sources.join(', ') + '</span>' +
        '<span class="rname">' + esc(r.name) + mark + '</span>' +
        '<span class="rphone">' + esc(fmtPhone(r.phone)) + '</span>' +
        '<span class="rnote">' + esc(r.email || '') + '</span></li>';
    }).join('');
  }

  function recCard(tag, rec, srcTitle) {
    return '<div class="rec__label"><span>' + tag + '</span><span class="rec__src">' + srcTitle + '</span></div>' +
      '<div class="rec__name">' + esc(rec.name) + '</div>' +
      '<dl class="rec__fields">' +
      '<div class="rec__row"><dt>Телефон</dt><dd>' + esc(fmtPhone(rec.phone)) + '</dd></div>' +
      '<div class="rec__row"><dt>Почта</dt><dd>' + esc(rec.email || '—') + '</dd></div>' +
      '<div class="rec__row"><dt>Комментарий</dt><dd>' + esc(rec.note || '—') + '</dd></div>' +
      '<div class="rec__row"><dt>Строки Excel</dt><dd>' + rec.sources.map(function (n) { return 'стр. ' + n; }).join(', ') + '</dd></div>' +
      '</dl>';
  }

  function renderConflicts() {
    var vm = viewModel();
    var box = $('conflictBox');
    var done = $('conflictDone');
    if (!state.imported || !state.clean) {
      box.hidden = true; done.hidden = false;
      $('doneTitle').textContent = 'Спорных пар пока нет';
      $('doneText').textContent = 'Сначала загрузите файл Excel — разбор появится здесь, если один телефон встретится с разными именами.';
      var db = done.querySelector('[data-nav]');
      db.dataset.nav = 'import'; db.textContent = 'К импорту';
      return;
    }
    var pending = state.clean.conflicts.filter(function (c) { return !state.decisions[c.phone]; });
    if (!pending.length) {
      box.hidden = true; done.hidden = false;
      var c0 = state.clean.conflicts[0];
      var dec = c0 ? state.decisions[c0.phone] : null;
      $('doneTitle').textContent = 'Спорных пар не осталось';
      $('doneText').textContent = dec === 'merge'
        ? 'Решение: это один человек. Строки ' + c0.rowsA.concat(c0.rowsB).join(' и ') + ' объединены вручную в одну запись — она уже в реестре и в CSV.'
        : (dec === 'split' ? 'Решение: это разные люди. Записи из строк ' + c0.rowsA.concat(c0.rowsB).join(' и ') + ' оставлены отдельно с пометкой «разные люди».' : 'Все пары разобраны.');
      var b = done.querySelector('[data-nav]');
      b.dataset.nav = 'registry'; b.textContent = 'Открыть реестр';
      return;
    }
    var c = pending[0];
    var recA = vm.records.filter(function (r) { return r.id === c.a; })[0];
    var recB = vm.records.filter(function (r) { return r.id === c.b; })[0];
    box.hidden = false; done.hidden = true;
    $('pairA').innerHTML = recCard('Запись A', recA, 'строка ' + recA.sources.join(', '));
    $('pairB').innerHTML = recCard('Запись B', recB, 'строка ' + recB.sources.join(', '));
    box.dataset.phone = c.phone;
  }

  function renderRegistry() {
    var vm = viewModel();
    var body = $('registryBody');
    var withPhone = vm.records.filter(function (r) { return r.status !== 'nophone'; });
    var noPhone = vm.records.filter(function (r) { return r.status === 'nophone'; });
    $('registryEmpty').hidden = vm.records.length > 0;
    $('regSummary').textContent = vm.records.length
      ? 'Строк Excel: ' + vm.stats.rows + ' · записей: ' + vm.stats.records + ' · учтено строк: ' + vm.stats.accounted + ' · потеряно: ' + vm.stats.lost
      : 'Импорт ещё не выполнялся';

    function rowHtml(r) {
      return '<tr>' +
        '<td data-label="Имя" class="cname">' + esc(r.name) + '</td>' +
        '<td data-label="Телефон" class="cphone">' + esc(fmtPhone(r.phone)) + '</td>' +
        '<td data-label="Почта" class="cmail">' + esc(r.email || '—').replace(/ · /g, '<br>') + '</td>' +
        '<td data-label="Комментарий" class="cnote">' + esc(r.note || '—') + '</td>' +
        '<td data-label="Строки Excel">' + srcBadges(r.sources) + '</td>' +
        '<td data-label="Статус"><span class="st st--' + r.status + '">' + statusLabel(r.status) + '</span></td>' +
        '</tr>';
    }
    var html = '';
    if (withPhone.length) {
      html += '<tr class="grp"><td colspan="6">С телефоном<span class="grp__n">' + withPhone.length + ' записей · ' +
        withPhone.reduce(function (n, r) { return n + r.sources.length; }, 0) + ' строк Excel</span></td></tr>';
      html += withPhone.map(rowHtml).join('');
    }
    if (noPhone.length) {
      html += '<tr class="grp"><td colspan="6">Без телефона — проверить вручную<span class="grp__n">' + noPhone.length + ' записи · ' +
        noPhone.reduce(function (n, r) { return n + r.sources.length; }, 0) + ' строк Excel</span></td></tr>';
      html += noPhone.map(rowHtml).join('');
    }
    body.innerHTML = html;
  }

  function switchView(name) {
    if (!VIEWS[name]) name = 'import';
    document.body.dataset.view = name;
    ['import', 'conflicts', 'registry'].forEach(function (v) {
      $('view' + v.charAt(0).toUpperCase() + v.slice(1)).hidden = v !== name;
    });
    Array.prototype.forEach.call(document.querySelectorAll('.nav__item'), function (b) {
      var on = b.dataset.nav === name;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('viewEyebrow').textContent = VIEWS[name].eyebrow;
    $('viewTitle').textContent = VIEWS[name].title;
    $('viewLead').textContent = VIEWS[name].lead;
  }

  function setStatus(text, kind) {
    var el = $('uploadStatus');
    el.textContent = text;
    el.classList.toggle('is-error', kind === 'error');
    el.classList.toggle('is-warn', kind === 'warn');
  }

  function renderAll() {
    renderSide();
    renderImport();
    renderConflicts();
    renderRegistry();
  }

  function importValidated(fileName, rows, errors) {
    var fresh = [];
    var skipped = 0;
    rows.forEach(function (r) {
      var key = fileName + '#' + r.row + '|' + r.name + '|' + r.phone + '|' + r.email + '|' + r.note;
      if (state.seenKeys[key]) { skipped++; return; }
      state.seenKeys[key] = true;
      fresh.push(r);
    });
    if (!fresh.length && state.imported) {
      state.skipped = skipped;
      setStatus('Повтор: файл «' + fileName + '» уже загружен. Новых строк 0, пропущено ' + skipped + ' — записи не умножились.', 'warn');
      renderAll();
      switchView('import');
      return;
    }
    if (!fresh.length) {
      setStatus('В файле не нашлось строк с контактами — проверьте заголовки: ' + 'Имя, Телефон, Почта, Комментарий.', 'error');
      return;
    }
    fresh.forEach(function (r) { state.rows.push(r); });
    state.fileName = fileName;
    state.imported = true;
    state.skipped = skipped;
    state.clean = window.CRM.clean(state.rows);
    var errTail = errors && errors.length ? ' Ошибочных строк: ' + errors.length + ' (' + errors[0].message + ').' : '';
    var repTail = skipped ? ' Повторных строк пропущено: ' + skipped + '.' : '';
    setStatus('Загружено: ' + fileName + ' — строк ' + state.rows.length + ', записей ' + viewModel().stats.records + '. Потеряно строк: ' + viewModel().stats.lost + '.' + repTail + errTail, errors && errors.length ? 'warn' : 'ok');
    renderAll();
    switchView('import');
  }

  function handleFile(file) {
    if (!file) return;
    setStatus('Читаю файл «' + file.name + '»…', 'ok');
    window.CRM.read(file).then(function (res) {
      var total = res.rows.length + res.errors.length;
      if (!total) { setStatus('Файл пуст: нет строк с контактами под заголовком.', 'error'); return; }
      importValidated(file.name, res.rows, res.errors);
    }).catch(function (e) {
      setStatus('Не удалось загрузить: ' + (e && e.message ? e.message : 'неизвестная ошибка'), 'error');
    });
  }

  // ===== CSV: защита от формул и выгрузка =====
  function csvCell(v) {
    var t = String(v == null ? '' : v);
    if (/^[\s]*[=+\-@]/.test(t) || /^[\t\r]/.test(t)) t = "'" + t;
    if (/[";\n\r]/.test(t)) t = '"' + t.replace(/"/g, '""') + '"';
    return t;
  }

  function buildCsv() {
    var vm = viewModel();
    var lines = [['Имя', 'Телефон', 'Почта', 'Комментарий', 'Строки Excel', 'Статус'].map(csvCell).join(';')];
    vm.records.forEach(function (r) {
      lines.push([r.name, r.phone ? fmtPhone(r.phone) : '', r.email, r.note,
        r.sources.join(', '), statusLabel(r.status)].map(csvCell).join(';'));
    });
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  function downloadCsv() {
    var csv = buildCsv();
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kontakt-demo.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    setStatus('CSV собран: записей ' + viewModel().records.length + '. Ячейки с «= + - @» экранированы апострофом.', 'ok');
  }

  window.CRM = window.CRM || {};
  window.CRM.exportCSV = buildCsv;
  window.CRM.csvCell = csvCell;

  function resetAll() {
    state.imported = false; state.fileName = ''; state.rows = []; state.rawByRow = {};
    state.clean = null; state.decisions = {}; state.seenKeys = {}; state.skipped = 0;
    $('upload').value = '';
    setStatus('Сброшено. В CRM 0 записей. Выберите .xlsx, чтобы загрузить базу заново.', 'ok');
    renderAll();
    switchView('import');
  }

  $('upload').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    handleFile(f);
    e.target.value = '';
  });
  $('exportCsv').addEventListener('click', downloadCsv);
  $('reset').addEventListener('click', resetAll);
  $('decMerge').addEventListener('click', function () {
    var p = $('conflictBox').dataset.phone;
    if (p) state.decisions[p] = 'merge';
    renderAll();
  });
  $('decSplit').addEventListener('click', function () {
    var p = $('conflictBox').dataset.phone;
    if (p) state.decisions[p] = 'split';
    renderAll();
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-nav]') : null;
    if (!t) return;
    var v = t.dataset.nav;
    switchView(v);
    var vm = viewModel();
    if (v === 'conflicts') {
      setStatus(!state.imported ? 'Спорных пар пока нет — сначала загрузите файл.'
        : (vm.stats.pending ? 'Спорные пары: ' + vm.stats.pending + ' ждёт решения. Один телефон — разные имена, автосклейки нет.'
          : 'Спорные пары разобраны. Записей в CRM: ' + vm.stats.records + ', потеряно строк: ' + vm.stats.lost + '.'), vm.stats.pending ? 'warn' : 'ok');
    } else if (v === 'registry') {
      setStatus('Реестр: записей ' + vm.stats.records + ', учтено строк ' + vm.stats.accounted + ' из ' + vm.stats.rows + ', потеряно ' + vm.stats.lost + '.', 'ok');
    } else if (state.imported) {
      setStatus('Импорт: строк ' + vm.stats.rows + ', записей ' + vm.stats.records + ', потеряно ' + vm.stats.lost + '. Файл ' + (state.fileName || '') + '.', 'ok');
    }
  });

  renderAll();
  switchView('import');
})();
