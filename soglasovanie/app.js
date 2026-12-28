/* Интерфейс «Визы»: рисует состояние из window.Flow и передаёт ему действия. */
(function () {
  'use strict';
  var Flow = window.Flow;
  var D = window.FlowData;
  var LIMIT = Flow.LIMIT;
  function $(sel, root) { return (root || document).querySelector(sel); }

  var el = {
    roleDept: $('#roleDept'), roleDir: $('#roleDir'), resetBtn: $('#resetBtn'),
    newBtn: $('#newBtn'), tabQueue: $('#tabQueue'), tabJournal: $('#tabJournal'),
    queuePane: $('#queuePane'), journalPane: $('#journalPane'),
    filters: $('#filters'), invList: $('#invList'), journalList: $('#journalList'),
    queueCount: $('#queueCount'), journalCount: $('#journalCount'),
    card: $('#card'), modal: $('#modal'), modalBackdrop: $('#modalBackdrop'),
    modalClose: $('#modalClose'), cancelBtn: $('#cancelBtn'), newForm: $('#newForm'),
    fNumber: $('#fNumber'), fSupplier: $('#fSupplier'), fAmount: $('#fAmount'), fPurpose: $('#fPurpose'),
    formRouteText: $('#formRouteText'), formDup: $('#formDup'), formErr: $('#formErr'),
    toast: $('#toast')
  };

  var ui = { rejectReason: '', rejectError: '', cardError: '' };
  var toastTimer = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmt(amount) {
    return String(Math.round(Number(amount))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
  }
  function toast(text) {
    el.toast.textContent = text;
    el.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.hidden = true; }, 2600);
  }
  function hideToast() {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    el.toast.hidden = true;
  }
  function findInv(st, id) {
    for (var i = 0; i < st.invoices.length; i++) if (st.invoices[i].id === id) return st.invoices[i];
    return null;
  }

  /* ---------- header / tabs / filters ---------- */
  function renderHeader(st) {
    [el.roleDept, el.roleDir].forEach(function (b) {
      var on = b.getAttribute('data-role') === st.role;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function renderTabs(st) {
    var isQ = st.tab === 'queue';
    el.tabQueue.classList.toggle('is-active', isQ);
    el.tabJournal.classList.toggle('is-active', !isQ);
    el.tabQueue.setAttribute('aria-selected', isQ ? 'true' : 'false');
    el.tabJournal.setAttribute('aria-selected', isQ ? 'false' : 'true');
    el.queuePane.hidden = !isQ;
    el.journalPane.hidden = isQ;
    el.queueCount.textContent = String(st.invoices.length);
    el.journalCount.textContent = String(st.journal.length);
  }
  function renderFilters(st, stats) {
    var defs = [
      ['all', 'Все', stats.all], ['dept', 'У отдела', stats.dept], ['dir', 'У директора', stats.dir],
      ['approved', 'Согласованы', stats.approved], ['rejected', 'Отклонены', stats.rejected]
    ];
    el.filters.innerHTML = defs.map(function (d) {
      var on = st.filter === d[0];
      return '<button type="button" class="chip' + (on ? ' is-active' : '') + '" data-filter="' + d[0] +
        '" aria-pressed="' + (on ? 'true' : 'false') + '">' + d[1] +
        ' <span class="chip__n">' + d[2] + '</span></button>';
    }).join('');
  }
  function renderList(st) {
    var items = st.filter === 'all' ? st.invoices : st.invoices.filter(function (x) { return x.status === st.filter; });
    if (!items.length) {
      el.invList.innerHTML = '<li class="empty">По этому фильтру счетов нет.</li>';
      return;
    }
    el.invList.innerHTML = items.map(function (inv) {
      var on = inv.id === st.selectedId;
      var submitted = inv.history[0];
      return '<li><button type="button" class="inv-row' + (on ? ' is-active' : '') + '" data-id="' + esc(inv.id) +
        '" aria-current="' + (on ? 'true' : 'false') + '">' +
        '<span class="inv-row__top"><span class="inv-row__num">№ ' + esc(inv.number) + '</span>' +
        '<span class="inv-row__amt">' + fmt(inv.amount) + '</span></span>' +
        '<span class="inv-row__sup">' + esc(inv.supplier) + '</span>' +
        '<span class="inv-row__bot"><span class="pill pill--' + inv.status + '">' + esc(D.statuses[inv.status].short) + '</span>' +
        '<span class="inv-row__time">' + esc(submitted ? submitted.time : '') + '</span></span>' +
        '</button></li>';
    }).join('');
  }
  function renderJournal() {
    var items = Flow.journal();
    if (!items.length) {
      el.journalList.innerHTML = '<li class="empty">Журнал пуст.</li>';
      return;
    }
    el.journalList.innerHTML = items.map(function (j) {
      return '<li class="jr"><span class="jr__time">' + esc(j.time) + '</span><div>' +
        '<p class="jr__title"><span class="jr__num">№ ' + esc(j.number) + '</span> · ' + esc(j.title) + '</p>' +
        '<p class="jr__meta">' + esc(j.actor) + ' · ' + esc(j.roleTitle) + '</p>' +
        (j.note ? '<p class="jr__note">' + esc(j.note) + '</p>' : '') +
        '</div></li>';
    }).join('');
  }

  /* ---------- card ---------- */
  function stampInfo(inv) {
    var last = inv.history[inv.history.length - 1];
    var date = last ? String(last.time).slice(0, 5) : '';
    if (inv.status === 'dept') return { cls: 'dept', main: 'НА РАССМОТРЕНИИ', sub: 'у руководителя отдела' };
    if (inv.status === 'dir') return { cls: 'dir', main: 'У ДИРЕКТОРА', sub: 'лимит превышен' };
    if (inv.status === 'approved') return { cls: 'approved', main: 'СОГЛАСОВАНО', sub: date };
    return { cls: 'rejected', main: 'ОТКЛОНЁН', sub: date };
  }

  function renderSteps(inv) {
    var titles = Flow.route(inv.amount);
    var keys = ['dept', 'dir'];
    var approved = {}, rejected = null, rejectedAt = null;
    inv.history.forEach(function (h) {
      if (h.type === 'approved' && h.stage) approved[h.stage] = h;
      if (h.type === 'rejected' && h.stage) { rejected = h; rejectedAt = h.stage; }
    });
    var out = '<ol class="steps">';
    for (var i = 0; i < 2; i++) {
      var key = keys[i];
      var role = D.roles[key];
      var inRoute = i < titles.length;
      var cls, dot, meta, title = role.title;
      if (!inRoute) {
        cls = 'step--ghost'; dot = '—';
        meta = 'Не требуется: сумма до ' + fmt(LIMIT) + ' включительно';
        title = role.title;
      } else if (approved[key]) {
        cls = 'step--done'; dot = '✓';
        meta = approved[key].actor + ' · согласовано ' + approved[key].time;
      } else if (rejectedAt === key) {
        cls = 'step--rejected'; dot = '×';
        meta = rejected.actor + ' · отказ ' + rejected.time;
      } else if (rejectedAt) {
        cls = 'step--ghost'; dot = '—';
        meta = 'Не наступит: счёт отклонён на предыдущем этапе';
      } else if ((inv.status === 'dept' && key === 'dept') || (inv.status === 'dir' && key === 'dir')) {
        cls = 'step--current'; dot = key === 'dept' ? '1' : '2';
        meta = 'Ждёт решения';
      } else {
        cls = ''; dot = '2';
        meta = 'Ожидает руководителя отдела';
      }
      out += '<li class="step ' + cls + '"><span class="step__dot" aria-hidden="true">' + dot + '</span>' +
        '<div><div class="step__title">' + esc(title) + '</div><div class="step__meta">' + esc(meta) + '</div></div></li>';
      if (i === 0) {
        out += '<li class="step__link' + (approved.dept ? ' step__link--done' : '') + '" aria-hidden="true"></li>';
      }
    }
    out += '</ol>';
    return out;
  }

  function renderAction(inv, role) {
    var roleInfo = D.roles[role];
    if (inv.status === 'dept' || inv.status === 'dir') {
      var need = D.roles[inv.status];
      var match = role === inv.status;
      var needStages = Flow.route(inv.amount);
      var h = '<div class="action">';
      h += '<div class="action__head"><p class="action__title">Решение: ' + esc(need.title) + '</p>' +
        '<span class="action__role' + (match ? ' action__role--match' : '') + '">Ваша роль: ' + esc(roleInfo.title) + '</span></div>';
      if (!match) {
        var why = inv.status === 'dept'
          ? 'Перепрыгнуть этап нельзя: сначала решение руководителя отдела.'
          : 'Этап руководителя отдела уже пройден — повторно его не согласовать. Переключите роль вверху.';
        h += '<p class="action__hint action__hint--lock">Вы в роли «' + esc(roleInfo.title) + '». Сейчас решает ' +
          esc(need.title.toLowerCase()) + '. ' + why + '</p>';
      } else if (inv.status === 'dir') {
        h += '<p class="action__hint">Руководитель отдела уже согласовал. Сумма выше ' + fmt(LIMIT) +
          ' — финальное слово за директором.</p>';
      } else if (needStages.length === 1) {
        h += '<p class="action__hint">Сумма в пределах лимита ' + fmt(LIMIT) +
          ' включительно: решение руководителя отдела финальное.</p>';
      } else {
        h += '<p class="action__hint">После согласования счёт уйдёт директору: сумма выше ' + fmt(LIMIT) + '.</p>';
      }
      if (match) {
        h += '<label class="field"><span class="field__label">Причина отказа (обязательна, если отклоняете)</span>' +
          '<input id="rejectReason" type="text" autocomplete="off" placeholder="Например, нет сметы или договора" maxlength="160"></label>';
      }
      if (ui.rejectError) h += '<p class="action__err" role="alert">' + esc(ui.rejectError) + '</p>';
      if (ui.cardError) h += '<p class="action__err" role="alert">' + esc(ui.cardError) + '</p>';
      h += '<div class="action__buttons">' +
        '<button type="button" class="btn btn--primary" id="approveBtn"' + (match ? '' : ' disabled') + '>Согласовать</button>' +
        '<button type="button" class="btn btn--terra" id="rejectBtn"' + (match ? '' : ' disabled') + '>Отклонить</button>' +
        '</div>';
      h += '<p class="action__note">Оплата здесь не отмечается: согласованный счёт передают в бухгалтерию.</p>';
      h += '</div>';
      return h;
    }
    if (inv.status === 'approved') {
      var approvals = inv.history.filter(function (x) { return x.type === 'approved'; }).length;
      var hint = approvals >= 2
        ? 'Оба решения зафиксированы в хронологии и журнале. Статус «оплачен» здесь не ставится — оплатой занимается бухгалтерия.'
        : 'Решение руководителя отдела зафиксировано: лимит не превышен, директор не требовался. Статус «оплачен» здесь не ставится — оплатой занимается бухгалтерия.';
      return '<div class="action action--ok"><p class="action__title">Маршрут пройден: счёт согласован</p>' +
        '<p class="action__hint">' + hint + '</p></div>';
    }
    var rej = inv.history[inv.history.length - 1];
    return '<div class="action action--rej"><p class="action__title">' +
      esc(rej.title.replace('Отклонено', 'Счёт отклонён')) + '</p>' +
      '<p class="action__hint">' + esc(rej.note) + '. Вернуть счёт в маршрут или согласовать заново нельзя — нужен новый документ.</p></div>';
  }

  function renderTimeline(inv) {
    return inv.history.map(function (h) {
      var cls = h.type === 'approved' ? 'approved' : h.type === 'rejected' ? 'rejected' : 'submitted';
      return '<li class="tl tl--' + cls + '"><span class="tl__dot" aria-hidden="true"></span><div>' +
        '<p class="tl__title">' + esc(h.title) + '</p>' +
        '<p class="tl__meta">' + esc(h.actor) + ' · ' + esc(h.roleTitle) + ' · ' + esc(h.time) + '</p>' +
        (h.note ? '<p class="tl__note">' + esc(h.note) + '</p>' : '') + '</div></li>';
    }).join('');
  }

  function renderCard(st) {
    var inv = findInv(st, st.selectedId);
    if (!inv) {
      el.card.innerHTML = '<p class="empty">Выберите счёт в очереди слева.</p>';
      return;
    }
    var stmp = stampInfo(inv);
    var over = inv.amount > LIMIT;
    var limitTag = over
      ? '<span class="limit-tag limit-tag--over">Выше лимита на ' + fmt(inv.amount - LIMIT) + ' — после отдела обязателен директор</span>'
      : '<span class="limit-tag limit-tag--within">До ' + fmt(LIMIT) + ' включительно — директор не требуется</span>';
    var h = '';
    h += '<div class="card__top"><div class="card__info">' +
      '<p class="eyebrow">Счёт на согласование</p>' +
      '<h2 id="cardTitle">Счёт № ' + esc(inv.number) + '</h2>' +
      '<p class="card__supplier">' + esc(inv.supplier) + '</p>' +
      '<p class="card__purpose">' + esc(inv.purpose) + '</p>' +
      '</div><div class="stamp stamp--' + stmp.cls + '" aria-label="Статус: ' + esc(D.statuses[inv.status].label) + '">' +
      '<span class="stamp__main">' + stmp.main + '</span><span class="stamp__sub">' + esc(stmp.sub) + '</span></div></div>';
    h += '<div class="amountrow"><div><span class="amount__lbl">Сумма счёта</span>' +
      '<strong class="amount__val">' + fmt(inv.amount) + '</strong></div>' + limitTag + '</div>';
    h += '<section class="route" aria-label="Маршрут решения"><div class="route__head"><h3>Маршрут решения</h3>' +
      '<span class="rule">До 100 000 ₽ включительно решает руководитель отдела; выше — после отдела обязателен директор.</span></div>' +
      renderSteps(inv) + '</section>';
    h += renderAction(inv, st.role);
    h += '<section class="history" aria-label="Хронология решений"><h3>Хронология решений</h3>' +
      '<ol class="timeline">' + renderTimeline(inv) + '</ol></section>';
    el.card.innerHTML = h;

    var reason = el.card.querySelector('#rejectReason');
    if (reason) {
      reason.value = ui.rejectReason;
      reason.addEventListener('input', function () { ui.rejectReason = reason.value; });
    }
    var ap = el.card.querySelector('#approveBtn');
    if (ap) ap.addEventListener('click', function () { onApprove(inv.id); });
    var rj = el.card.querySelector('#rejectBtn');
    if (rj) rj.addEventListener('click', function () { onReject(inv.id); });
  }

  function renderAll() {
    var st = Flow.getState();
    var stats = Flow.stats();
    renderHeader(st);
    renderTabs(st);
    renderFilters(st, stats);
    renderList(st);
    renderJournal();
    renderCard(st);
  }

  /* ---------- actions ---------- */
  function clearCardUi() { ui.rejectReason = ''; ui.rejectError = ''; ui.cardError = ''; }

  function onApprove(id) {
    hideToast();
    ui.cardError = '';
    var res = Flow.approve(id);
    if (!res.ok) { ui.cardError = res.error; renderAll(); return; }
    clearCardUi();
    renderAll();
  }
  function onReject(id) {
    hideToast();
    var inp = el.card.querySelector('#rejectReason');
    ui.rejectReason = inp ? inp.value : ui.rejectReason;
    ui.rejectError = '';
    ui.cardError = '';
    var res = Flow.reject(ui.rejectReason, id);
    if (!res.ok) { ui.rejectError = res.error; renderAll(); return; }
    clearCardUi();
    renderAll();
  }
  function onRole(role) {
    hideToast();
    clearCardUi();
    Flow.setRole(role);
    renderAll();
  }
  function onReset() {
    clearCardUi();
    Flow.reset();
    renderAll();
    toast('Демо сброшено к исходной очереди');
  }

  /* ---------- modal ---------- */
  function setFormMsg(dupText, errText) {
    if (dupText) { el.formDup.textContent = dupText; el.formDup.hidden = false; }
    else { el.formDup.hidden = true; el.formDup.textContent = ''; }
    if (errText) { el.formErr.textContent = errText; el.formErr.hidden = false; }
    else { el.formErr.hidden = true; el.formErr.textContent = ''; }
  }
  function updateFormPreview() {
    var raw = String(el.fAmount.value || '').replace(/[\s\u00a0₽]/g, '').replace(',', '.');
    var n = Number(raw);
    if (!raw || !isFinite(n) || n <= 0) {
      el.formRouteText.textContent = 'Укажите сумму — покажем этапы согласования';
    } else {
      var r = Flow.route(n);
      el.formRouteText.textContent = r.join(' → ') +
        (r.length > 1 ? ' · сумма выше ' + fmt(LIMIT) : ' · сумма до ' + fmt(LIMIT) + ' включительно');
    }
    var dup = Flow.checkDuplicate(el.fNumber.value, el.fSupplier.value);
    if (dup) {
      setFormMsg('Похоже на дубль: счёт № ' + dup.number + ' от ' + dup.supplier + ' уже есть в реестре.', null);
    } else {
      setFormMsg(null, null);
    }
  }
  function openModal() {
    hideToast();
    el.newForm.reset();
    setFormMsg(null, null);
    updateFormPreview();
    el.modal.hidden = false;
    el.fNumber.focus();
  }
  function closeModal() {
    el.modal.hidden = true;
  }
  function submitForm(ev) {
    ev.preventDefault();
    var res = Flow.createInvoice({
      number: el.fNumber.value, supplier: el.fSupplier.value,
      amount: el.fAmount.value, purpose: el.fPurpose.value
    });
    if (!res.ok) {
      var dup = res.duplicate ? res.error : null;
      setFormMsg(dup, dup || res.error);
      return;
    }
    closeModal();
    clearCardUi();
    renderAll();
    toast('Счёт № ' + res.invoice.number + ' отправлен руководителю отдела');
  }

  /* ---------- events ---------- */
  el.roleDept.addEventListener('click', function () { onRole('dept'); });
  el.roleDir.addEventListener('click', function () { onRole('dir'); });
  el.resetBtn.addEventListener('click', onReset);
  el.newBtn.addEventListener('click', openModal);
  el.modalClose.addEventListener('click', closeModal);
  el.cancelBtn.addEventListener('click', closeModal);
  el.modalBackdrop.addEventListener('click', closeModal);
  el.newForm.addEventListener('submit', submitForm);
  [el.fNumber, el.fSupplier, el.fAmount, el.fPurpose].forEach(function (inp) {
    inp.addEventListener('input', updateFormPreview);
  });
  el.tabQueue.addEventListener('click', function () { Flow.setTab('queue'); renderAll(); });
  el.tabJournal.addEventListener('click', function () { Flow.setTab('journal'); renderAll(); });
  el.filters.addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    Flow.setFilter(b.getAttribute('data-filter'));
    var list = $('#invList');
    if (list) list.scrollTop = 0;
    renderAll();
  });
  el.invList.addEventListener('click', function (e) {
    var b = e.target.closest('.inv-row');
    if (!b) return;
    hideToast();
    clearCardUi();
    Flow.setTab('queue');
    Flow.select(b.getAttribute('data-id'));
    renderAll();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !el.modal.hidden) closeModal();
  });

  renderAll();
})();
