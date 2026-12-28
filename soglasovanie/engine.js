/* Логика «Визы»: маршрут по сумме, этапы, запреты, журнал. Без DOM и без сети. */
(function () {
  'use strict';
  var D = window.FlowData;
  var LIMIT = D.limit;
  var ROLE = D.roles;
  var nextSeq = 1000;
  var state;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[«»"'`]/g, '')
      .replace(/\s+/g, '');
  }
  function parseAmount(raw) {
    var s = String(raw == null ? '' : raw).replace(/[\s\u00a0₽]/g, '').replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    return Number(s);
  }
  function nowLabel() {
    var d = new Date();
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function atNow() {
    var d = new Date();
    return d.getFullYear() * 100000000 + (d.getMonth() + 1) * 1000000 + d.getDate() * 10000 + d.getHours() * 100 + d.getMinutes();
  }

  /* Этапы маршрута по сумме. До 100 000 ₽ включительно — один этап, выше — два. */
  function route(amount) {
    var n = parseAmount(amount);
    if (!isFinite(n) || n <= 0) return [];
    return n <= LIMIT ? [D.stages[0].title] : [D.stages[0].title, D.stages[1].title];
  }

  function buildInitial() {
    var invoices = clone(D.initialInvoices);
    var journal = [];
    invoices.forEach(function (inv) {
      inv.history.forEach(function (h) {
        journal.push({
          id: inv.id, number: inv.number, time: h.time, at: h.at,
          actor: h.actor, roleTitle: h.roleTitle, title: h.title, note: h.note || '', type: h.type
        });
      });
    });
    journal.sort(function (a, b) { return a.at - b.at; });
    return { role: 'dept', filter: 'all', tab: 'queue', selectedId: 'inv-148', invoices: invoices, journal: journal };
  }

  function find(id) {
    for (var i = 0; i < state.invoices.length; i++) {
      if (state.invoices[i].id === id) return state.invoices[i];
    }
    return null;
  }

  function addEvent(inv, ev) {
    ev.at = ev.at || atNow();
    inv.history.push(ev);
    state.journal.push({
      id: inv.id, number: inv.number, time: ev.time, at: ev.at,
      actor: ev.actor, roleTitle: ev.roleTitle, title: ev.title, note: ev.note || '', type: ev.type
    });
  }

  function setRole(role) {
    if (!ROLE[role]) return { ok: false, error: 'Неизвестная роль.' };
    state.role = role;
    return { ok: true };
  }
  function select(id) {
    if (!find(id)) return { ok: false, error: 'Счёт не найден.' };
    state.selectedId = id;
    return { ok: true };
  }
  function setFilter(f) {
    if (['all', 'dept', 'dir', 'approved', 'rejected'].indexOf(f) < 0) return { ok: false, error: 'Неизвестный фильтр.' };
    state.filter = f;
    return { ok: true };
  }
  function setTab(t) {
    if (t !== 'queue' && t !== 'journal') return { ok: false, error: 'Неизвестная вкладка.' };
    state.tab = t;
    return { ok: true };
  }

  function checkDuplicate(number, supplier, exceptId) {
    var n = norm(number), s = norm(supplier);
    if (!n || !s) return null;
    for (var i = 0; i < state.invoices.length; i++) {
      var inv = state.invoices[i];
      if (inv.id === exceptId) continue;
      if (norm(inv.number) === n && norm(inv.supplier) === s) return inv;
    }
    return null;
  }

  function createInvoice(input) {
    input = input || {};
    var number = String(input.number == null ? '' : input.number).trim();
    var supplier = String(input.supplier == null ? '' : input.supplier).trim();
    var purpose = String(input.purpose == null ? '' : input.purpose).trim();
    var rawAmount = String(input.amount == null ? '' : input.amount).trim();
    if (!number) return { ok: false, field: 'number', error: 'Укажите номер счёта.' };
    if (!supplier) return { ok: false, field: 'supplier', error: 'Укажите поставщика.' };
    var amount = parseAmount(rawAmount);
    if (!isFinite(amount) || amount <= 0) return { ok: false, field: 'amount', error: 'Укажите сумму в рублях больше нуля.' };
    if (Math.round(amount) !== amount) return { ok: false, field: 'amount', error: 'Сумма — целое число рублей.' };
    if (amount > 100000000) return { ok: false, field: 'amount', error: 'Слишком большая сумма для демо (до 100 000 000 ₽).' };
    if (!purpose) return { ok: false, field: 'purpose', error: 'Укажите назначение платежа.' };
    var dup = checkDuplicate(number, supplier);
    if (dup) {
      return {
        ok: false, field: 'number', duplicate: true, dupId: dup.id,
        error: 'Дубль: счёт № ' + dup.number + ' от ' + dup.supplier + ' уже есть в реестре. Повторно не создаём.'
      };
    }
    var time = nowLabel(), at = atNow();
    var inv = {
      id: 'inv-' + (++nextSeq), number: number, supplier: supplier,
      amount: amount, purpose: purpose, status: 'dept', history: []
    };
    addEvent(inv, {
      type: 'submitted', stage: null, time: time, at: at,
      actor: 'Автор заявки', roleTitle: 'Менеджер проекта',
      title: 'Счёт подан на согласование', note: ''
    });
    state.invoices.unshift(inv);
    state.selectedId = inv.id;
    state.filter = 'all';
    state.tab = 'queue';
    return { ok: true, invoice: clone(inv) };
  }

  function approve(id) {
    var inv = find(id || state.selectedId);
    if (!inv) return { ok: false, error: 'Счёт не найден.' };
    if (inv.status !== 'dept' && inv.status !== 'dir') {
      return { ok: false, error: 'Решение уже принято: повторно согласовать этап нельзя.' };
    }
    var needRole = inv.status;
    if (state.role !== needRole) {
      return {
        ok: false,
        error: needRole === 'dept'
          ? 'Пропуск этапа запрещён: сначала решает руководитель отдела.'
          : 'Этап руководителя отдела уже пройден — сейчас решение за директором.'
      };
    }
    var r = route(inv.amount);
    var role = ROLE[state.role];
    var time = nowLabel(), at = atNow();
    var ev;
    if (inv.status === 'dept') {
      if (r.length > 1) {
        inv.status = 'dir';
        ev = {
          type: 'approved', stage: 'dept', time: time, at: at, actor: role.person, roleTitle: role.title,
          title: 'Согласовано руководителем отдела',
          note: 'Сумма выше 100 000 ₽ — счёт передан директору'
        };
      } else {
        inv.status = 'approved';
        ev = {
          type: 'approved', stage: 'dept', time: time, at: at, actor: role.person, roleTitle: role.title,
          title: 'Согласовано руководителем отдела',
          note: 'В пределах лимита 100 000 ₽ — директор не требуется'
        };
      }
    } else {
      if (r.length < 2 || inv.amount <= LIMIT) {
        return { ok: false, error: 'Этап директора не предусмотрен для суммы в пределах лимита.' };
      }
      inv.status = 'approved';
      ev = {
        type: 'approved', stage: 'dir', time: time, at: at, actor: role.person, roleTitle: role.title,
        title: 'Согласовано директором', note: 'Маршрут пройден полностью'
      };
    }
    addEvent(inv, ev);
    return { ok: true, invoice: clone(inv) };
  }

  /* Отказ: только на текущем этапе, только своей ролью и только с причиной. */
  function reject(reason, id) {
    var inv = find(id || state.selectedId);
    if (!inv) return { ok: false, error: 'Счёт не найден.' };
    if (inv.status !== 'dept' && inv.status !== 'dir') {
      return { ok: false, error: 'Решение уже принято: повторный отказ невозможен.' };
    }
    var needRole = inv.status;
    if (state.role !== needRole) {
      return {
        ok: false,
        error: needRole === 'dept'
          ? 'Отклонить может только руководитель отдела: пропуск этапа запрещён.'
          : 'Этап руководителя отдела уже пройден — отказ теперь за директором.'
      };
    }
    var why = String(reason == null ? '' : reason).trim();
    if (!why) return { ok: false, field: 'reason', error: 'Укажите причину отказа: без причины отказ не принимается.' };
    var role = ROLE[state.role];
    var stage = inv.status;
    inv.status = 'rejected';
    addEvent(inv, {
      type: 'rejected', stage: stage, time: nowLabel(), at: atNow(), actor: role.person, roleTitle: role.title,
      title: stage === 'dept' ? 'Отклонено руководителем отдела' : 'Отклонено директором',
      note: 'Причина: ' + why
    });
    return { ok: true, invoice: clone(inv) };
  }

  function stats() {
    var s = { all: state.invoices.length, dept: 0, dir: 0, approved: 0, rejected: 0, total: 0 };
    state.invoices.forEach(function (inv) { s[inv.status] += 1; s.total += inv.amount; });
    return s;
  }

  function reset() {
    state = buildInitial();
    return { ok: true };
  }

  /* Оплата в демо не отмечается: метода для неё нет намеренно. */
  window.Flow = {
    LIMIT: LIMIT,
    route: route,
    getState: function () { return clone(state); },
    stats: stats,
    setRole: setRole,
    select: select,
    setFilter: setFilter,
    setTab: setTab,
    createInvoice: createInvoice,
    create: createInvoice,
    checkDuplicate: function (number, supplier) {
      var d = checkDuplicate(number, supplier);
      return d ? { id: d.id, number: d.number, supplier: d.supplier } : null;
    },
    approve: function (id) { return approve(id); },
    reject: function (reason, id) { return reject(reason, id); },
    journal: function () { return clone(state.journal).reverse(); },
    reset: reset
  };

  state = buildInitial();
})();
