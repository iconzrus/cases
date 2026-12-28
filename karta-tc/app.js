(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var DEFAULT_ID = 105;

  // Резервные данные образца: используются, только если excel.js не подключён.
  function fallbackData() {
    return {
      lots: [
        { id: 101, area: 45, price: 9000000, tenant: 'Кофейня' },
        { id: 102, area: 38, price: 7600000, tenant: 'Аптека' },
        { id: 103, area: 52, price: 10660000, tenant: 'Цветы' },
        { id: 104, area: 48, price: 9840000, tenant: 'Пекарня' },
        { id: 105, area: 64, price: 12800000, tenant: 'Мята' },
        { id: 106, area: 72, price: 14040000, tenant: 'Спорттовары' },
        { id: 107, area: 85, price: 16150000, tenant: '' },
        { id: 108, area: 58, price: 11600000, tenant: 'Книги' },
        { id: 109, area: 120, price: 22800000, tenant: 'Маркет' },
        { id: 110, area: 31, price: 6820000, tenant: 'Кофе с собой' },
        { id: 111, area: 95, price: 18050000, tenant: 'Обувь' },
        { id: 112, area: 66, price: 13200000, tenant: 'Салон связи' }
      ],
      errors: [
        { row: 14, message: 'Строка 14: номер 105 уже указан в строке 6' },
        { row: 15, message: 'Строка 15: площадь помещения 113 должна быть больше нуля' }
      ]
    };
  }

  // Геометрия секций: форма, позиция номера и площади.
  var GEOM = {
    101: { d: 'M56 40H132V232H40V56Z', num: [90, 132], area: [90, 160] },
    102: { d: 'M138 40H220V232H138Z', num: [179, 132], area: [179, 160] },
    103: { d: 'M226 40H330V232H290L226 172Z', num: [272, 118], area: [272, 145] },
    104: { d: 'M336 40H440V145H412V232H336Z', num: [390, 104], area: [390, 131] },
    105: { d: 'M446 40H570V232H446Z', num: [508, 132], area: [508, 160] },
    106: { d: 'M576 40H744L760 56V232H576Z', num: [664, 132], area: [664, 160] },
    107: { d: 'M40 288H156V480H56L40 464Z', num: [96, 382], area: [96, 410] },
    108: { d: 'M162 288H252V480H162Z', num: [207, 382], area: [207, 410] },
    109: { d: 'M258 288H440V480H370V398H258Z', num: [340, 340], area: [340, 367] },
    110: { d: 'M446 288H536V480H490L446 436Z', num: [495, 378], area: [495, 405] },
    111: { d: 'M542 288H654V480H542Z', num: [598, 382], area: [598, 410] },
    112: { d: 'M660 288H744L760 304V480H660Z', num: [712, 388], area: [712, 415] }
  };

  var state = {
    lots: [],
    errors: [],
    reportErrors: [],
    selected: null,
    small: false,
    priceMax: 0,
    tenant: 'all',
    editorOpen: false
  };

  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return new Intl.NumberFormat('ru-RU').format(n); };
  var rub = function (n) { return fmt(n) + '\u00A0₽'; };
  var cloneReport = function (errors) {
    return (Array.isArray(errors) ? errors : []).map(function (e) {
      return { row: e && e.row, message: e && e.message != null ? String(e.message) : '' };
    });
  };

  function readInitial() {
    var src = (window.TC && window.TC.initial) ? window.TC.initial : fallbackData();
    return {
      lots: (Array.isArray(src.lots) ? src.lots : []).map(function (l) {
        return { id: Number(l.id), area: Number(l.area), price: Number(l.price), tenant: l.tenant == null ? '' : String(l.tenant) };
      }),
      errors: cloneReport(src.errors)
    };
  }

  function dataMaxPrice() {
    return state.lots.reduce(function (m, l) { return l.price > m ? l.price : m; }, 0);
  }

  function resetFilters() {
    state.small = false;
    state.tenant = 'all';
    state.priceMax = dataMaxPrice();
    var price = $('price');
    var top = Math.max(100000, Math.ceil(state.priceMax / 100000) * 100000);
    price.max = String(top);
    price.value = String(top);
    state.priceMax = top;
    syncFilterUI();
  }

  function syncFilterUI() {
    $('small').setAttribute('aria-pressed', state.small ? 'true' : 'false');
    $('tenant').value = state.tenant;
    $('priceOut').textContent = rub(Number($('price').value));
  }

  function isVisible(lot) {
    if (state.small && lot.area > 50) return false;
    if (lot.price > Number($('price').value)) return false;
    if (state.tenant === 'yes' && !lot.tenant) return false;
    if (state.tenant === 'no' && lot.tenant) return false;
    return true;
  }

  function visibleLots() {
    return state.lots.filter(isVisible);
  }

  function lotById(id) {
    for (var i = 0; i < state.lots.length; i++) {
      if (state.lots[i].id === id) return state.lots[i];
    }
    return null;
  }

  /* ---------- SVG-план ---------- */
  function buildPlan() {
    var root = $('lots');
    while (root.firstChild) root.removeChild(root.firstChild);
    var usedSlots = state.lots.filter(function (l) { return GEOM[l.id]; }).map(function (l) { return l.id; });
    var freeSlots = Object.keys(GEOM).map(Number).filter(function (id) { return usedSlots.indexOf(id) < 0; });
    state.slots = {};
    state.lots.forEach(function (lot) {
      var g = GEOM[lot.id] || GEOM[freeSlots.shift()] || null;
      if (!g) return;
      state.slots[lot.id] = g;
      var grp = document.createElementNS(SVG_NS, 'g');
      grp.setAttribute('class', 'lot');
      grp.setAttribute('data-lot', String(lot.id));
      grp.setAttribute('tabindex', '0');
      grp.setAttribute('role', 'button');
      grp.setAttribute('aria-label', 'Секция ' + lot.id + ', ' + lot.area + ' м², ' + fmt(lot.price) + ' рублей');

      var path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('class', 'lot__shape');
      path.setAttribute('d', g.d);
      grp.appendChild(path);

      var num = document.createElementNS(SVG_NS, 'text');
      num.setAttribute('class', 'lot__num');
      num.setAttribute('x', g.num[0]);
      num.setAttribute('y', g.num[1]);
      num.textContent = String(lot.id);
      grp.appendChild(num);

      var area = document.createElementNS(SVG_NS, 'text');
      area.setAttribute('class', 'lot__area');
      area.setAttribute('x', g.area[0]);
      area.setAttribute('y', g.area[1]);
      area.textContent = lot.area + ' м²';
      grp.appendChild(area);

      grp.addEventListener('click', function () { selectLot(lot.id, false); });
      grp.addEventListener('keydown', function (ev) { onLotKey(ev, lot.id); });
      grp.addEventListener('focus', function () {
        if (grp.classList.contains('is-dim')) return;
      });
      root.appendChild(grp);
    });
  }

  function onLotKey(ev, id) {
    var key = ev.key;
    if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
      ev.preventDefault();
      if (!lotById(id) || !isVisible(lotById(id))) return;
      selectLot(id, true);
      return;
    }
    if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'ArrowUp' && key !== 'ArrowDown') return;
    ev.preventDefault();
    var vis = visibleLots();
    if (!vis.length) return;
    var order = state.lots.filter(isVisible).map(function (l) { return l.id; });
    var idx = order.indexOf(id);
    if (idx < 0) { selectLot(order[0], true); return; }
    var next = key === 'ArrowRight' || key === 'ArrowDown' ? (idx + 1) % order.length : (idx - 1 + order.length) % order.length;
    selectLot(order[next], true);
  }

  function selectLot(id, focus) {
    var lot = lotById(id);
    if (!lot || !isVisible(lot)) return;
    state.selected = id;
    render();
    if (focus) {
      var el = document.querySelector('svg .lot[data-lot="' + id + '"]');
      if (el) el.focus();
    }
  }

  function renderPlan() {
    var nodes = document.querySelectorAll('#lots .lot');
    for (var i = 0; i < nodes.length; i++) {
      var grp = nodes[i];
      var id = Number(grp.getAttribute('data-lot'));
      var lot = lotById(id);
      if (!lot) continue;
      var vis = isVisible(lot);
      grp.classList.toggle('is-selected', vis && id === state.selected);
      grp.classList.toggle('is-dim', !vis);
      grp.classList.toggle('lot--busy', !!lot.tenant);
      grp.classList.toggle('lot--free', !lot.tenant);
      grp.setAttribute('aria-pressed', vis && id === state.selected ? 'true' : 'false');
      grp.setAttribute('aria-disabled', vis ? 'false' : 'true');
      grp.setAttribute('tabindex', vis ? '0' : '-1');
    }
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function renderDetail(vis) {
    var box = $('detail');
    while (box.firstChild) box.removeChild(box.firstChild);
    var lot = state.selected != null ? lotById(state.selected) : null;
    if (!lot || !isVisible(lot)) {
      box.classList.add('detail--empty');
      box.appendChild(el('span', 'detail__eyebrow', 'Подбор'));
      box.appendChild(el('h2', '', 'Ничего не найдено'));
      box.appendChild(el('p', '', 'Под выбранные площадь, цену и арендатора нет ни одной секции. Ослабьте фильтры или вернитесь к полному плану.'));
      var btn = el('button', 'empty-reset', 'Сбросить фильтры');
      btn.type = 'button';
      btn.setAttribute('data-reset', '');
      btn.addEventListener('click', applyReset);
      box.appendChild(btn);
      return;
    }
    box.classList.remove('detail--empty');
    var top = el('div', 'detail__top');
    top.appendChild(el('span', 'detail__eyebrow', 'Секция · 1 этаж'));
    top.appendChild(el('span', 'detail__num', String(lot.id)));
    box.appendChild(top);

    box.appendChild(el('div', 'detail__label', 'Цена продажи'));
    var price = el('div', 'detail__price', fmt(lot.price));
    price.appendChild(el('small', '', '₽'));
    box.appendChild(price);
    box.appendChild(el('div', 'detail__ppm', fmt(Math.round(lot.price / lot.area)) + '\u00A0₽ за м²'));

    var dl = document.createElement('dl');
    dl.className = 'detail__grid';
    var rows = [
      ['Площадь', lot.area + ' м²'],
      ['Цена за м²', rub(Math.round(lot.price / lot.area))],
      ['Арендатор', lot.tenant ? lot.tenant : 'без арендатора'],
      ['Статус', lot.tenant ? 'есть арендатор' : 'свободно']
    ];
    rows.forEach(function (r) {
      var row = el('div', 'detail__row');
      row.appendChild(el('dt', '', r[0]));
      var dd = el('dd');
      if (r[0] === 'Арендатор') {
        dd.className = lot.tenant ? '' : 'detail__tenant--empty';
      }
      if (r[0] === 'Статус') {
        var st = el('span', 'detail__status');
        st.appendChild(el('span', 'detail__dot' + (lot.tenant ? '' : ' detail__dot--free')));
        st.appendChild(document.createTextNode(r[1]));
        dd.appendChild(st);
      } else {
        dd.textContent = r[1];
      }
      row.appendChild(dd);
      dl.appendChild(row);
    });
    box.appendChild(dl);
    box.appendChild(el('div', 'detail__foot', 'Секция ' + lot.id + ' выделена на плане янтарным. В списке ниже — все помещения, прошедшие фильтры.'));
  }

  function renderTable(vis) {
    var body = $('rows');
    while (body.firstChild) body.removeChild(body.firstChild);
    vis.forEach(function (lot) {
      var tr = document.createElement('tr');
      tr.setAttribute('data-lot', String(lot.id));
      if (lot.id === state.selected) tr.classList.add('is-selected');

      var tdId = document.createElement('td');
      tdId.className = 'cell-num';
      var btn = el('button', 'row-btn', String(lot.id));
      btn.type = 'button';
      btn.addEventListener('click', function () { selectLot(lot.id, false); });
      tdId.appendChild(btn);
      tr.appendChild(tdId);

      tr.appendChild(el('td', '', lot.area + ' м²'));
      tr.appendChild(el('td', 'is-right', rub(lot.price)));
      tr.appendChild(el('td', 'is-right col-ppm', rub(Math.round(lot.price / lot.area))));
      var tdT = el('td', lot.tenant ? '' : 'muted', lot.tenant ? lot.tenant : 'без арендатора');
      tr.appendChild(tdT);

      tr.addEventListener('click', function () { selectLot(lot.id, false); });
      body.appendChild(tr);
    });
  }

  function render() {
    var vis = visibleLots();
    if (state.selected != null) {
      var sel = lotById(state.selected);
      if (!sel || !isVisible(sel)) {
        state.selected = vis.length ? vis[0].id : null;
      }
    } else if (vis.length) {
      state.selected = vis[0].id;
    }
    renderPlan();
    renderDetail(vis);
    renderTable(vis);
    $('count').textContent = 'Найдено: ' + vis.length + ' из ' + state.lots.length;
    $('planEmpty').hidden = vis.length > 0;
    $('listEmpty').hidden = vis.length > 0;
    renderEditor();
  }

  /* ---------- Редактор ---------- */
  function setStatus(text, isError) {
    var s = $('editorStatus');
    s.textContent = text;
    s.classList.toggle('is-error', !!isError);
  }

  function fillReport(list, items, renderItem, emptyText) {
    while (list.firstChild) list.removeChild(list.firstChild);
    if (!items.length) {
      var li0 = el('li', 'report__empty', emptyText);
      list.appendChild(li0);
      return;
    }
    items.forEach(function (item) { list.appendChild(renderItem(item)); });
  }

  function renderEditor() {
    $('errCount').textContent = String(state.reportErrors.length);
    $('okCount').textContent = String(state.lots.length);
    fillReport($('report'), state.reportErrors, function (e) {
      var li = el('li');
      li.appendChild(el('span', 'report__row', e.row != null ? 'Строка ' + e.row : 'Файл'));
      var msg = e.message || 'ошибка в строке';
      var prefix = e.row != null ? 'Строка ' + e.row + ':' : '';
      if (prefix && msg.indexOf(prefix) === 0) msg = msg.slice(prefix.length).replace(/^\s+/, '');
      li.appendChild(el('span', '', msg));
      return li;
    }, 'Ошибок нет — все строки приняты.');
    fillReport($('accepted'), state.lots, function (l) {
      var li = el('li');
      li.appendChild(el('span', 'report__row', '№' + l.id));
      li.appendChild(el('span', '', l.area + ' м² · ' + rub(l.price) + ' · ' + (l.tenant || 'без арендатора')));
      return li;
    }, 'Помещений нет.');
  }

  function setEditorOpen(open) {
    state.editorOpen = open;
    $('editorPanel').hidden = !open;
    var selBlocks = [document.querySelector('.intro'), document.querySelector('.board'), $('listWrap')];
    selBlocks.forEach(function (n) { if (n) n.hidden = open; });
    $('editor').classList.toggle('is-active', open);
    $('editor').setAttribute('aria-pressed', open ? 'true' : 'false');
    $('tabSelect').classList.toggle('is-active', !open);
    $('tabSelect').setAttribute('aria-pressed', open ? 'false' : 'true');
    if (open) {
      renderEditor();
      $('editorPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function normalizeLots(lots) {
    if (!Array.isArray(lots)) return [];
    var out = [];
    lots.forEach(function (l) {
      if (!l) return;
      var id = Number(l.id), area = Number(l.area), price = Number(l.price);
      if (!isFinite(id) || !isFinite(area) || !isFinite(price) || area <= 0 || price < 0) return;
      out.push({ id: id, area: area, price: price, tenant: l.tenant == null ? '' : String(l.tenant) });
    });
    return out;
  }

  function applyDataset(lots, errors, keepSelection) {
    state.lots = lots;
    state.errors = cloneReport(errors);
    state.reportErrors = cloneReport(errors);
    resetFilters();
    var keep = null;
    if (keepSelection && state.selected != null) {
      var cur = lotById(state.selected);
      if (cur && isVisible(cur)) keep = cur.id;
    }
    state.selected = keep != null ? keep : (state.lots.length ? state.lots[0].id : null);
    buildPlan();
    render();
  }

  function onUpload(ev) {
    var input = ev.target;
    var file = input.files && input.files[0];
    if (!file) return;
    if (!window.TC || typeof window.TC.read !== 'function') {
      setStatus('Модуль excel.js не загружен — данные не изменены.', true);
      input.value = '';
      return;
    }
    setStatus('Читаю файл «' + file.name + '»…', false);
    Promise.resolve()
      .then(function () { return window.TC.read(file); })
      .then(function (res) {
        if (!res || !Array.isArray(res.lots) || !Array.isArray(res.errors)) {
          throw new Error('не удалось разобрать книгу');
        }
        var lots = normalizeLots(res.lots);
        var errs = cloneReport(res.errors);
        if (!lots.length) {
          state.reportErrors = errs;
          renderEditor();
          setStatus('В файле нет корректных строк — данные на странице не изменены.', true);
          return;
        }
        applyDataset(lots, errs, true);
        var msg = 'Файл «' + file.name + '»: принято помещений — ' + lots.length + ', строк с ошибками — ' + errs.length + '.';
        if (errs.length) msg += ' Ошибочные строки не попали на план.';
        setStatus(msg, false);
      })
      .catch(function (err) {
        setStatus('Файл не распознан (' + (err && err.message ? err.message : 'ошибка чтения') + ') — данные на странице не изменены.', true);
      })
      .then(function () { input.value = ''; });
  }

  function restoreSample() {
    var data = readInitial();
    applyDataset(normalizeLots(data.lots), data.errors, false);
    state.selected = lotById(DEFAULT_ID) ? DEFAULT_ID : state.selected;
    render();
    setStatus('Возвращены данные образца sample.xlsx: ' + state.lots.length + ' помещений, ошибок — ' + state.errors.length + '.', false);
  }

  function applyReset() {
    resetFilters();
    render();
  }

  function bind() {
    $('small').addEventListener('click', function () {
      state.small = !state.small;
      syncFilterUI();
      render();
    });
    $('price').addEventListener('input', function () {
      syncFilterUI();
      render();
    });
    $('tenant').addEventListener('change', function () {
      state.tenant = $('tenant').value;
      render();
    });
    $('reset').addEventListener('click', applyReset);
    document.querySelectorAll('[data-reset]').forEach(function (b) {
      b.addEventListener('click', applyReset);
    });
    $('editor').addEventListener('click', function () { setEditorOpen(true); });
    $('tabSelect').addEventListener('click', function () { setEditorOpen(false); });
    $('upload').addEventListener('change', onUpload);
    $('restore').addEventListener('click', restoreSample);
  }

  function init() {
    var data = readInitial();
    state.lots = normalizeLots(data.lots);
    state.errors = cloneReport(data.errors);
    state.reportErrors = cloneReport(data.errors);
    buildPlan();
    bind();
    resetFilters();
    state.selected = lotById(DEFAULT_ID) ? DEFAULT_ID : (state.lots.length ? state.lots[0].id : null);
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
