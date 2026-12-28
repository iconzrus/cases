(() => {
  'use strict';

  /* ============ Константы ============ */
  const backend = () => window.OrbitaBackend;
  const OWNERS = ['Анна', 'Илья', 'Директор'];
  const DUE_OPTIONS = ['12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
  const AD_HL = /(монтаж[а-яё]*|пять\s+дн[а-яё]*|5\s*дн[а-яё]*|пяти\s+дн[а-яё]*)/gi;
  const RULE_HL = /(пять\s+рабочих\s+дней|отгруз[а-яё]*|отгруж[а-яё]*|монтаж[а-яё]*)/gi;

  const ICON_PATHS = {
    chat: 'M3 5.2A2.2 2.2 0 0 1 5.2 3h5.6A2.2 2.2 0 0 1 13 5.2v3.2a2.2 2.2 0 0 1-2.2 2.2H8l-3 2.5v-2.6A2.2 2.2 0 0 1 3 8.3z',
    deals: 'M3 6.2h10v6.3a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 12.5zM6 6.2V4.7A1.2 1.2 0 0 1 7.2 3.5h1.6A1.2 1.2 0 0 1 10 4.7v1.5M3 9.1h10',
    tasks: 'M4 3.5h8a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 12 12.5H4A1.5 1.5 0 0 1 2.5 11V5A1.5 1.5 0 0 1 4 3.5zM5.6 8l1.7 1.7 3.2-3.4',
    book: 'M2.8 5.6c1.7-.9 3.5-.8 5.2.3 1.7-1.1 3.5-1.2 5.2-.3v7c-1.7-.9-3.5-.8-5.2.3-1.7-1.1-3.5-1.2-5.2-.3zM8 5.9v7',
    log: 'M3.2 5.1A5.4 5.4 0 1 1 2.6 8M3.2 2.6v2.5h2.5M8 5.3V8l1.9 1.2',
    menu: 'M2.8 4.5h10.4M2.8 8h10.4M2.8 11.5h10.4',
    close: 'M3.6 3.6l8.8 8.8M12.4 3.6l-8.8 8.8',
    arrowUp: 'M8 12.8V3.4M4.2 7.2L8 3.4l3.8 3.8',
    arrowRight: 'M3 8h10M9.2 4.2L13 8l-3.8 3.8',
    chevronRight: 'M6 3.6L10.4 8 6 12.4',
    clock: 'M8 2.8a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 0-10.4zM8 5.2V8l2 1.2',
    reset: 'M2.8 8a5.2 5.2 0 1 0 1.6-3.8M2.8 2.7v2.7h2.7',
    check: 'M3.2 8.4l3 3 6.6-6.8',
    alert: 'M8 2.6l5.6 9.8H2.4zM8 6.3v2.6M8 10.6v.5',
    edit: 'M9.6 3.6l2.8 2.8M3.4 12.6l.6-3 6.6-6.6a1 1 0 0 1 1.4 0l1 1a1 1 0 0 1 0 1.4L6.4 12z',
    doc: 'M4 2.8h5l3 3v7.4H4zM9 2.8v3h3M5.8 8.4h4.4M5.8 10.6h4.4',
    megaphone: 'M4.4 6.6v2.8l1.8.4 5.6 2.9V3.3L6.2 6.2zM13.4 6.4a3 3 0 0 1 0 3.2M6.8 10.4l.6 2.6h1.6',
    person: 'M8 3.2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3.4 12.8c.5-2.2 2.3-3.4 4.6-3.4s4.1 1.2 4.6 3.4',
    dot: 'M8 6.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z'
  };

  /* ============ DOM-хелперы ============ */
  function h(tag, props, ...kids) {
    const node = document.createElement(tag);
    if (props) {
      for (const k of Object.keys(props)) {
        const v = props[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else if (k === 'disabled') node.disabled = !!v;
        else if (k === 'selected') node.selected = !!v;
        else if (k === 'value') node.value = v;
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : String(v));
      }
    }
    appendKids(node, kids);
    return node;
  }

  function appendKids(node, kids) {
    for (const kid of kids) {
      if (kid === null || kid === undefined || kid === false) continue;
      if (Array.isArray(kid)) appendKids(node, kid);
      else if (kid instanceof Node) node.appendChild(kid);
      else node.appendChild(document.createTextNode(String(kid)));
    }
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  function svgIcon(name, cls) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    if (cls) svg.setAttribute('class', cls);
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', ICON_PATHS[name] || ICON_PATHS.dot);
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', name === 'dot' ? '1.2' : '1.5');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p);
    return svg;
  }

  function orbitMark() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const mk = (d, sw) => {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      p.setAttribute('stroke', '#df5a10');
      p.setAttribute('stroke-width', sw);
      p.setAttribute('stroke-linecap', 'round');
      svg.appendChild(p);
    };
    mk('M2.2 8.8c1.6-3.6 10-4.6 11.6-.8', 1.5);
    mk('M13.8 7.2c-1.6 3.6-10 4.6-11.6.8', 1.5);
    mk('M5 4.9c2.4-1.6 5.4-1.4 6.8.5', 1.2);
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', '8'); c.setAttribute('cy', '8'); c.setAttribute('r', '1.7'); c.setAttribute('fill', '#df5a10');
    svg.appendChild(c);
    return svg;
  }

  function rackNode() {
    const tpl = document.getElementById('rackTpl');
    if (!tpl) return null;
    return document.importNode(tpl.content, true);
  }

  const $id = (id) => document.getElementById(id);
  const viewEl = $id('view');
  const viewBody = $id('viewBody');

  /* ============ Состояние экрана ============ */
  let S = null;
  let busy = false;
  let loading = true;
  let loadError = null;
  let view = 'dialog';
  let dealFilter = 'all';
  let findingsOnly = false;
  let modal = null;
  let lastPlanItems = null;
  let scrollToBottomNext = false;

  /* ============ Форматирование ============ */
  let fmt;
  try { fmt = new Intl.NumberFormat('ru-RU'); } catch (e) { fmt = { format: (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') }; }
  const fmtNum = (n) => fmt.format(Math.round(Number(n) || 0));
  const money = (n) => fmtNum(n) + ' ₽';
  const timeMin = (t) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
  };
  function plural(n, forms) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }

  function normState(raw) {
    const s = Object.assign({}, raw || {});
    s.rev = Number(s.rev) || 0;
    s.time = typeof s.time === 'string' && s.time ? s.time : '12:00';
    s.model = typeof s.model === 'string' ? s.model : '';
    s.deals = Array.isArray(s.deals) ? s.deals : [];
    s.ads = Array.isArray(s.ads) ? s.ads : [];
    s.rule = typeof s.rule === 'string' ? s.rule : '';
    s.findings = Array.isArray(s.findings) ? s.findings.map(String) : [];
    s.risk = Number(s.risk) || 0;
    s.conflict = !!s.conflict;
    s.drafts = {
      sales: s.drafts && typeof s.drafts.sales === 'string' ? s.drafts.sales : '',
      marketing: s.drafts && typeof s.drafts.marketing === 'string' ? s.drafts.marketing : ''
    };
    s.tasks = Array.isArray(s.tasks) ? s.tasks : [];
    s.plan = s.plan && Array.isArray(s.plan.items) ? { items: s.plan.items } : null;
    s.log = Array.isArray(s.log) ? s.log : [];
    s.messages = Array.isArray(s.messages) ? s.messages : [];
    return s;
  }

  /* ============ Доступ к данным состояния ============ */
  const deals = () => (S && Array.isArray(S.deals) ? S.deals : []);
  const ads = () => (S && Array.isArray(S.ads) ? S.ads : []);
  const findings = () => (S && Array.isArray(S.findings) ? S.findings.map(String) : []);
  const tasks = () => (S && Array.isArray(S.tasks) ? S.tasks : []);
  const getDeal = (id) => deals().find((d) => d && String(d.id) === String(id)) || null;
  const getAd = (id) => ads().find((a) => a && String(a.id) === String(id)) || null;
  const dealsOfAd = (adId) => deals().filter((d) => d && d.ad === adId);
  const findingDeals = () => { const set = new Set(findings()); return deals().filter((d) => d && set.has(String(d.id))); };
  const openFindingDeals = () => findingDeals().filter((d) => d.status === 'открыта');
  const primaryAd = () => getAd('A17') || ads()[0] || null;
  const primaryAdId = () => { const a = primaryAd(); return a ? a.id : 'A17'; };
  const salesDraftRef = () => findings()[0] || 'C-01';
  const ruleRef = () => (S && S.ruleRef) || 'R4';

  /* ============ Сеть ============ */
  function setBusyUI(on) {
    document.body.classList.toggle('is-busy', !!on);
    const bar = $id('progress');
    if (bar) bar.hidden = !on;
    const send = $id('sendBtn');
    if (send) send.disabled = !!on || !S;
  }

  function toast(msg, kind) {
    const root = $id('toastRoot');
    if (!root) return;
    const el = h('div', { class: 'toast ' + (kind || 'info'), role: kind === 'error' ? 'alert' : 'status' },
      svgIcon(kind === 'error' ? 'alert' : 'check'),
      h('span', { text: String(msg) })
    );
    root.appendChild(el);
    while (root.children.length > 3) root.removeChild(root.firstChild);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, kind === 'error' ? 6000 : 3600);
  }

  async function sendAction(action, payload) {
    if (busy || !S) return false;
    if (action === 'approve' && !(S.plan && Array.isArray(S.plan.items))) { toast('План не активен — подтверждать нечего.', 'error'); return false; }
    if (action === 'cancel' && !S.plan) return false;
    busy = true;
    setBusyUI(true);
    let ok = false;
    try {
      const api = backend();
      if (!api) throw new Error('Локальный движок не загружен.');
      let data = null;
      let status = 200;
      let errMsg = '';
      try {
        data = api.action(Object.assign({ action: action, rev: S.rev }, payload || {}));
      } catch (err) {
        status = (err && err.status) || 400;
        errMsg = (err && (err.apiMessage || err.message)) || '';
      }
      if (status !== 200) {
        const msg = errMsg.trim() ? errMsg : ('Действие не выполнено (код ' + status + ').');
        toast(msg, 'error');
      } else if (!data || typeof data !== 'object' || !Array.isArray(data.messages)) {
        toast('Локальный движок вернул неожиданный ответ. Обновите страницу.', 'error');
      } else {
        const prevMsgCount = S.messages.length;
        S = normState(data);
        if (S.plan && Array.isArray(S.plan.items)) lastPlanItems = S.plan.items.slice();
        if (action === 'reset' || S.messages.length <= 1) lastPlanItems = null;
        scrollToBottomNext = view === 'dialog' && (S.messages.length > prevMsgCount || ['ask', 'propose', 'advance', 'approve', 'complete', 'cancel'].includes(action));
        busy = false;
        setBusyUI(false);
        renderAll();
        ok = true;
      }
    } catch (err) {
      toast('Не удалось выполнить действие в браузере. Обновите страницу.', 'error');
    } finally {
      if (busy) { busy = false; setBusyUI(false); }
      if (!ok) { renderTopbar(); renderView(); renderComposer(); }
    }
    return ok;
  }

  async function sendAsk(raw) {
    const text = String(raw == null ? '' : raw).trim();
    if (!text || busy || !S) return;
    const ok = await sendAction('ask', { text: text });
    if (ok) {
      const ta = $id('composerInput');
      ta.value = '';
      autoGrow(ta);
    }
  }

  function autoGrow(ta) {
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 120) + 'px';
  }

  async function loadState() {
    loading = true;
    loadError = null;
    S = null;
    renderAll();
    try {
      const api = backend();
      if (!api) throw new Error('Локальный движок не загрузился.');
      const data = api.getState();
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Локальный движок вернул пустой ответ.');
      loading = false;
      loadError = null;
      S = normState(data);
      if (S.plan && Array.isArray(S.plan.items)) lastPlanItems = S.plan.items.slice();
      scrollToBottomNext = false;
      renderAll();
      viewEl.scrollTop = 0;
    } catch (err) {
      loading = false;
      loadError = (err && err.message) ? err.message : 'Нет данных локального движка.';
      S = null;
      renderAll();
    }
  }

  /* ============ Каркас отрисовки ============ */
  function renderAll() {
    closeModalIfGone();
    renderNav();
    renderTopbar();
    renderModel();
    renderView();
    renderInspector();
    renderModal();
    renderComposer();
  }

  function renderNav() {
    const nav = $id('nav');
    clear(nav);
    const items = [
      { id: 'dialog', label: 'Диалог', icon: 'chat' },
      { id: 'deals', label: 'Сделки', icon: 'deals', count: true },
      { id: 'tasks', label: 'Поручения', icon: 'tasks' },
      { id: 'kb', label: 'База знаний', icon: 'book' },
      { id: 'log', label: 'Журнал', icon: 'log' }
    ];
    items.forEach((item) => {
      const active = view === item.id;
      const btn = h('button', {
        class: 'nav-item' + (active ? ' active' : ''),
        type: 'button',
        'aria-current': active ? 'page' : null,
        onclick: () => setView(item.id)
      });
      const ico = h('span', { class: 'nav-ico' });
      ico.appendChild(svgIcon(item.icon));
      btn.appendChild(ico);
      btn.appendChild(h('span', { class: 'nav-label', text: item.label }));
      if (item.count) btn.appendChild(h('span', { class: 'nav-count', text: S ? String(deals().length) : '…' }));
      nav.appendChild(btn);
    });
  }

  function renderTopbar() {
    const time = S ? (S.time || '12:00') : '12:00';
    const tt = $id('timeText');
    if (tt) tt.textContent = 'Демо · Пт ' + time;
    const adv = $id('advanceBtn');
    if (adv) {
      adv.disabled = !S || busy || timeMin(time) >= timeMin('14:00');
      adv.title = adv.disabled ? 'Демо-время уже 14:00' : 'Перевести демо-часы к 14:00';
    }
    const rst = $id('resetBtn');
    if (rst) rst.disabled = !S || busy;
  }

  function renderModel() {
    const el = $id('modelText');
    if (!el) return;
    if (loading) el.textContent = 'Загрузка…';
    else if (loadError) el.textContent = 'Движок не запущен';
    else el.textContent = S.model || 'Демо · разбор по правилам';
  }

  function renderComposer() {
    const comp = $id('composer');
    if (!comp) return;
    comp.hidden = !(view === 'dialog' && S && !loadError);
    const send = $id('sendBtn');
    if (send) send.disabled = busy || !S;
    const hints = $id('hints');
    if (hints) Array.prototype.forEach.call(hints.children, (b) => { b.disabled = busy || !S; });
  }

  function setView(id) {
    view = id;
    closeDrawers();
    scrollToBottomNext = false;
    renderNav();
    renderComposer();
    renderInspector();
    renderView();
    viewEl.scrollTop = view === 'dialog' ? viewEl.scrollHeight : 0;
  }

  function renderView() {
    const body = viewBody;
    const prevScroll = viewEl.scrollTop;
    clear(body);
    body.classList.toggle('wide', view !== 'dialog');
    if (loading) { body.appendChild(loadingNode()); return; }
    if (loadError) { body.appendChild(errorNode()); return; }
    if (!S) return;
    if (view === 'deals') body.appendChild(dealsView());
    else if (view === 'tasks') body.appendChild(tasksView());
    else if (view === 'kb') body.appendChild(kbView());
    else if (view === 'log') body.appendChild(logView());
    else body.appendChild(dialogView());
    if (scrollToBottomNext) {
      scrollToBottomNext = false;
      viewEl.scrollTop = viewEl.scrollHeight;
    } else {
      viewEl.scrollTop = prevScroll;
    }
  }

  function loadingNode() {
    return h('div', { class: 'loading', role: 'status', 'aria-busy': 'true' },
      h('div', { class: 'loading-label' }, h('span', { class: 'spinner' }), h('span', { text: 'Загружаем состояние стенда…' })),
      h('div', { class: 'skel h1' }),
      h('div', { class: 'skel line w80' }),
      h('div', { class: 'skel line w60' }),
      h('div', { class: 'skel card' })
    );
  }

  function errorNode() {
    const n = h('div', { class: 'error-panel', role: 'alert' });
    n.appendChild(h('div', { class: 'error-title', text: 'Не удалось загрузить состояние' }));
    n.appendChild(h('div', { class: 'error-text', text: 'Локальный движок не запустился: ' + (loadError || 'нет данных') + '. Обновите страницу или нажмите «Повторить».' }));
    const btn = h('button', { class: 'btn btn-dark', type: 'button', onclick: () => loadState() }, svgIcon('reset'), h('span', { text: 'Повторить' }));
    n.appendChild(btn);
    return n;
  }

  /* ============ Диалог ============ */
  function dialogView() {
    const wrap = h('div', { class: 'msg-list', id: 'msgList' });
    const msgs = Array.isArray(S.messages) ? S.messages : [];
    let lastPlanIdx = -1;
    if (!msgs.length) {
      wrap.appendChild(h('div', { class: 'msg-row' }, h('div', { class: 'bubble-assistant', text: 'Стенд пуст. Нажмите подсказку под полем ввода или напишите команду, например «Проверь новые заявки».' })));
    }
    msgs.forEach((m, i) => { if (m && m.role === 'assistant' && m.kind === 'plan') lastPlanIdx = i; });
    const activePlanIdx = (S.plan && lastPlanIdx !== -1) ? lastPlanIdx : -1;
    msgs.forEach((m, i) => {
      if (!m || typeof m !== 'object') return;
      if (m.role === 'user') {
        wrap.appendChild(h('div', { class: 'msg-row user' }, h('div', { class: 'bubble-user', text: m.text || '' })));
        return;
      }
      if (m.kind === 'plan') {
        const node = planMessageCard(m, i === activePlanIdx);
        if (node) wrap.appendChild(node);
        return;
      }
      if (m.kind === 'analysis' && i === msgs.findLastIndex(x => x.kind === 'analysis')) {
        wrap.appendChild(reportBlock(m));
        return;
      }
      if (m.kind === 'analysis' || m.kind === 'report') {
        wrap.appendChild(insightBlock(m));
        return;
      }
      wrap.appendChild(h('div', { class: 'msg-row' }, h('div', { class: 'bubble-assistant', text: m.text || '' })));
    });
    if (S.plan && activePlanIdx === -1) {
      const card = planCard(S.plan.items || [], true, null);
      if (card) wrap.appendChild(card);
    }
    if (tasks().length) {
      wrap.appendChild(tasksBlock(tasks(), { title: 'Поручения' }));
    }
    return wrap;
  }

  function reportBlock(m) {
    const sec = h('section', { class: 'report', 'aria-label': 'Сводка координатора' });
    sec.appendChild(h('div', { class: 'report-head' },
      h('span', { class: 'mark' }, orbitMark()),
      h('span', { class: 'report-author', text: 'Координатор' }),
      S.time ? h('span', { class: 'report-time', text: S.time }) : null
    ));
    sec.appendChild(h('h2', { text: 'Монтаж за пять дней?' }));
    sec.appendChild(h('p', { class: 'report-text', text: m.text || '' }));
    sec.appendChild(artBlock());
    if (!S.plan && !tasks().length) {
      const row = h('div', { class: 'report-cta' });
      const cta = h('button', { class: 'cta-main', type: 'button', onclick: () => sendAction('propose') },
        svgIcon('arrowRight'), h('span', { text: 'Подготовить поручения' }));
      cta.disabled = busy;
      row.appendChild(cta);
      row.appendChild(h('span', { class: 'cta-note', text: 'Покажем план до записи: кто, что и до какого часа.' }));
      sec.appendChild(row);
    }
    return sec;
  }

  function legendNode() {
    const item = (cls, label) => h('span', { class: 'legend-item' }, h('i', { class: 'lg ' + cls }), h('span', { text: label }));
    return h('span', { class: 'legend' },
      item('lg-cinn', 'прямое ожидание'),
      item('lg-gray', 'остальные'),
      item('lg-hatch', 'закрытые')
    );
  }

  function artBlock() {
    const art = h('div', { class: 'art', role: 'group', 'aria-label': 'Кампании и открытые сделки' });
    art.appendChild(h('div', { class: 'art-top' },
      h('span', { class: 'art-title', text: 'Обещания в объявлениях' }),
      legendNode()
    ));
    const bands = h('div', { class: 'bands' });
    const list = ads();
    if (list.length) list.forEach((ad) => bands.appendChild(bandRow(ad)));
    else bands.appendChild(h('div', { class: 'empty-inline', text: 'Объявления не загружены.' }));
    art.appendChild(bands);

    const split = h('div', { class: 'art-split' });
    split.appendChild(metricNode());
    split.appendChild(miniDeals());
    art.appendChild(split);

    const closed = findingDeals().filter((d) => d.status !== 'открыта');
    if (closed.length) {
      art.appendChild(h('div', { class: 'art-note', text: 'Закрытые обращения не входят в сумму: ' + closed.map((d) => d.id).join(', ') + '.' }));
    }
    return art;
  }

  function bandRow(ad) {
    const id = String(ad.id || '');
    const list = dealsOfAd(id);
    const fset = new Set(findings());
    const fcount = list.filter((d) => fset.has(String(d.id))).length;
    const row = h('button', {
      class: 'band-row', type: 'button',
      title: 'Открыть обращения кампании ' + id,
      'aria-label': 'Кампания ' + id + ', ' + fcount + ' из ' + list.length + ' с прямым ожиданием',
      onclick: () => openModal({ type: 'campaign', ad: id })
    });
    row.appendChild(h('span', { class: 'band-id', text: id }));
    const track = h('span', { class: 'band-track' });
    if (!list.length) track.appendChild(h('span', { class: 'seg' }));
    list.forEach((d) => {
      const isFinding = fset.has(String(d.id));
      const closed = d.status !== 'открыта';
      let cls = 'seg';
      if (isFinding) cls += ' cinn';
      if (closed) cls += ' hatch';
      const seg = h('span', {
        class: cls, title: d.id + ' · ' + (d.status || '') + ' · ' + money(d.amount),
        role: 'img', 'aria-label': d.id + ', ' + (d.status || '') + ', ' + money(d.amount)
      });
      seg.addEventListener('click', (ev) => {
        ev.stopPropagation();
        openModal({ type: 'deal', id: String(d.id) });
      });
      track.appendChild(seg);
    });
    row.appendChild(track);
    const cnt = h('span', { class: 'band-count' + (fcount === 0 ? ' zero' : '') });
    cnt.appendChild(h('b', { text: String(fcount) }));
    cnt.appendChild(document.createTextNode(' из ' + list.length));
    row.appendChild(cnt);
    return row;
  }

  function metricNode() {
    const open = openFindingDeals();
    const btn = h('button', {
      class: 'metric', type: 'button', title: 'Открыть выборку открытых сделок',
      onclick: () => openModal({ type: 'opendeals' })
    });
    btn.appendChild(h('span', { class: 'metric-sum', text: money(S.risk) }));
    const cap = h('span', { class: 'metric-cap' });
    cap.appendChild(h('span', { text: 'Открытые сделки' }));
    cap.appendChild(svgIcon('chevronRight'));
    btn.appendChild(cap);
    const sub = open.length
      ? open.map((d) => d.id).join(' · ') + ' · ' + open.length + ' ' + plural(open.length, ['сделка', 'сделки', 'сделок'])
      : 'нет открытых обращений в сводке';
    btn.appendChild(h('span', { class: 'metric-sub', text: sub }));
    return btn;
  }

  function miniDeals() {
    const wrap = h('div', { class: 'deal-mini-list' });
    const list = findingDeals();
    if (!list.length) {
      wrap.appendChild(h('div', { class: 'empty-inline', text: 'Обращений с прямым ожиданием не осталось.' }));
      return wrap;
    }
    list.slice(0, 3).forEach((d) => {
      const btn = h('button', { class: 'deal-mini', type: 'button', title: 'Открыть сделку ' + d.id, onclick: () => openModal({ type: 'deal', id: String(d.id) }) });
      const main = h('span', { class: 'deal-mini-main' });
      main.appendChild(h('span', { class: 'deal-mini-name', text: d.company || d.id }));
      main.appendChild(h('span', { class: 'deal-mini-meta', text: d.id + ' · ' + (d.ad || '') + ' · ' + (d.status || '') }));
      btn.appendChild(main);
      btn.appendChild(h('span', { class: 'deal-mini-amount' + (d.status !== 'открыта' ? ' closed' : ''), text: money(d.amount) }));
      wrap.appendChild(btn);
    });
    if (list.length > 3) wrap.appendChild(h('div', { class: 'empty-inline', text: 'И ещё ' + (list.length - 3) + ' в разделе «Сделки».' }));
    return wrap;
  }

  function insightBlock(m) {
    const isReport = m.kind === 'report';
    const box = h('section', { class: 'insight' + (isReport ? ' report-kind' : '') });
    const head = h('div', { class: 'insight-head' });
    head.appendChild(h('span', { class: 'mark' }, isReport ? svgIcon('check') : orbitMark()));
    head.appendChild(h('span', { text: isReport ? 'Отчёт' : 'Координатор' }));
    if (S.time) head.appendChild(h('span', { class: 'report-time', text: S.time }));
    box.appendChild(head);
    box.appendChild(h('div', { class: 'insight-body', text: m.text || '' }));
    return box;
  }

  /* ============ План и задачи ============ */
  function planItemRow(it, idx, interactive) {
    const row = h('div', { class: 'plan-item' });
    const ref = it.ref == null ? '' : String(it.ref);
    if (ref) {
      row.appendChild(h('button', {
        class: 'chip chip-ref', type: 'button', text: ref,
        title: 'Открыть основание ' + ref,
        onclick: (ev) => { ev.stopPropagation(); openRef(ref); }
      }));
    } else {
      row.appendChild(h('span', { class: 'chip', text: '—' }));
    }
    row.appendChild(h('div', { class: 'plan-item-title', text: it.title || '' }));
    const ctrls = h('div', { class: 'plan-item-controls' });
    if (interactive) {
      const owners = OWNERS.slice();
      const dues = DUE_OPTIONS.slice();
      const curOwner = it.owner || owners[0];
      const curDue = it.due || '13:00';
      if (!owners.includes(curOwner)) owners.push(curOwner);
      if (!dues.includes(curDue)) { dues.push(curDue); dues.sort((a, b) => timeMin(a) - timeMin(b)); }
      const selOwner = h('select', { class: 'ctl-select', 'aria-label': 'Исполнитель: ' + (it.title || '') });
      owners.forEach((o) => selOwner.appendChild(h('option', { text: o, value: o, selected: o === curOwner })));
      selOwner.value = curOwner;
      selOwner.disabled = busy;
      selOwner.addEventListener('change', async () => {
        const ok = await sendAction('reassign', { index: idx, owner: selOwner.value, due: curDue });
        if (!ok) renderView();
      });
      const selDue = h('select', { class: 'ctl-select', 'aria-label': 'Срок: ' + (it.title || '') });
      dues.forEach((t) => selDue.appendChild(h('option', { text: t, value: t, selected: t === curDue })));
      selDue.value = curDue;
      selDue.disabled = busy;
      selDue.addEventListener('change', async () => {
        const ok = await sendAction('reassign', { index: idx, owner: curOwner, due: selDue.value });
        if (!ok) renderView();
      });
      ctrls.appendChild(selOwner);
      ctrls.appendChild(selDue);
    } else {
      ctrls.appendChild(h('span', { class: 'chip', text: (it.owner || '—') + ' · ' + (it.due || '—') }));
    }
    row.appendChild(ctrls);
    return row;
  }

  function planCard(items, interactive, msg) {
    const list = Array.isArray(items) ? items : [];
    const hasText = !!(msg && msg.text);
    if (!interactive && !list.length && !hasText) return null;
    const card = h('div', { class: 'plan-card' });
    const head = h('div', { class: 'plan-head' });
    head.appendChild(h('span', { class: 'mark' }, svgIcon('tasks')));
    head.appendChild(h('span', { class: 'plan-title', text: 'План поручений' }));
    head.appendChild(h('span', { class: 'chip ' + (interactive ? 'chip-warn' : ''), text: interactive ? 'ждёт подтверждения' : 'запись' }));
    card.appendChild(head);
    if (hasText) card.appendChild(h('div', { class: 'plan-lead', text: msg.text }));
    if (list.length) {
      const wrap = h('div', { class: 'plan-items' });
      list.forEach((it, idx) => wrap.appendChild(planItemRow(it || {}, idx, interactive)));
      card.appendChild(wrap);
    }
    if (interactive) {
      const foot = h('div', { class: 'plan-foot' });
      foot.appendChild(h('span', { class: 'plan-hint', text: 'Подтверждение создаёт задачи. Письма и реклама не отправляются. Смена исполнителя или срока требует подтверждения заново.' }));
      const actions = h('div', { class: 'plan-actions' });
      const cancelBtn = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Отменить', onclick: () => sendAction('cancel') });
      cancelBtn.disabled = busy;
      const okBtn = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => sendAction('approve') },
        svgIcon('check'), h('span', { text: 'Подтвердить план' }));
      okBtn.disabled = busy;
      actions.appendChild(cancelBtn);
      actions.appendChild(okBtn);
      foot.appendChild(actions);
      card.appendChild(foot);
    }
    return card;
  }

  function planMessageCard(m, interactive) {
    if (interactive && S.plan) return planCard(S.plan.items || [], true, m);
    return planCard(lastPlanItems || [], false, m);
  }

  function dealStatusChip(status) {
    const s = String(status || '');
    const cls = s === 'выиграна' ? 'chip-won' : s === 'проиграна' ? 'chip-lost' : 'chip-open';
    return h('span', { class: 'chip chip-dot ' + cls, text: s || '—' });
  }

  function taskStatusChip(status) {
    const s = String(status || 'В работе');
    const cls = s === 'Готово' ? 'chip-done' : s === 'Просрочено' ? 'chip-overdue' : 'chip-work';
    return h('span', { class: 'chip chip-dot ' + cls, text: s });
  }

  function taskCard(t) {
    const st = String(t.status || 'В работе');
    const cls = st === 'Готово' ? ' done' : st === 'Просрочено' ? ' overdue' : '';
    const card = h('article', { class: 'task-card' + cls });
    const top = h('div', { class: 'task-top' });
    top.appendChild(h('div', { class: 'task-title', text: t.title || 'Задача' }));
    top.appendChild(taskStatusChip(st));
    card.appendChild(top);

    const meta = h('div', { class: 'task-meta' });
    meta.appendChild(h('span', { class: 'task-meta-item' }, svgIcon('person'), h('span', { text: t.owner || '—' })));
    meta.appendChild(h('span', { class: 'task-meta-item' }, svgIcon('clock'), h('span', { text: 'до ' + (t.due || '—') })));
    const ref = t.ref == null ? '' : String(t.ref);
    if (ref) {
      meta.appendChild(h('button', {
        class: 'chip chip-ref', type: 'button', text: ref, title: 'Открыть основание ' + ref,
        onclick: () => openRef(ref)
      }));
    }
    card.appendChild(meta);

    if (t.note) card.appendChild(h('div', { class: 'task-note', text: t.note }));
    if (st !== 'Готово') {
      const form = h('div', { class: 'task-complete' });
      const inp = h('input', { type: 'text', placeholder: 'Пометка к завершению (необязательно)', 'aria-label': 'Пометка к завершению: ' + (t.title || '') });
      const btn = h('button', { class: 'btn btn-soft', type: 'button', onclick: () => sendAction('complete', { id: t.id, note: inp.value }) },
        svgIcon('check'), h('span', { text: 'Завершить' }));
      btn.disabled = busy;
      form.appendChild(inp);
      form.appendChild(btn);
      card.appendChild(form);
    }
    return card;
  }

  function tasksBlock(list, opts) {
    const wrap = h('section', { class: 'tasks-block' });
    const title = (opts && opts.title) || 'Поручения';
    const work = list.filter((t) => t.status === 'В работе').length;
    const done = list.filter((t) => t.status === 'Готово').length;
    const over = list.filter((t) => t.status === 'Просрочено').length;
    const parts = [];
    if (work) parts.push(work + ' в работе');
    if (over) parts.push(over + ' ' + plural(over, ['просрочено', 'просрочено', 'просрочено']));
    if (done) parts.push(done + ' ' + plural(done, ['готово', 'готово', 'готово']));
    const head = h('div', { class: 'tasks-block-head' },
      h('span', { class: 'mark' }, svgIcon('check')),
      h('span', { class: 'tasks-block-title', text: title }),
      h('span', { class: 'chip', text: parts.join(' · ') || String(list.length) })
    );
    wrap.appendChild(head);
    list.forEach((t) => wrap.appendChild(taskCard(t || {})));
    return wrap;
  }

  /* ============ Разделы ============ */
  function dealsView() {
    const page = h('div', { class: 'page' });
    const list = deals();
    const fset = new Set(findings());
    page.appendChild(h('div', { class: 'page-head' },
      h('div', null,
        h('h2', { class: 'page-title', text: 'Сделки' }),
        h('p', { class: 'page-sub', text: 'Обращения недели и объявление, по которому они пришли. Метка слева от ID — прямое ожидание из сводки.' })
      )
    ));

    page.appendChild(h('div', { class: 'stat-row' },
      h('div', { class: 'stat' }, h('span', { class: 'stat-num', text: String(list.length) }), h('span', { class: 'stat-cap', text: 'обращений за неделю' })),
      h('div', { class: 'stat' }, h('span', { class: 'stat-num cinn', text: findings().length + ' из ' + dealsOfAd(primaryAdId()).length }), h('span', { class: 'stat-cap', text: 'с прямым ожиданием в ' + primaryAdId() })),
      h('div', { class: 'stat' }, h('span', { class: 'stat-num', text: money(S.risk) }), h('span', { class: 'stat-cap', text: 'открытые сделки в сводке' }))
    ));

    const filters = h('div', { class: 'filters' });
    const statuses = [
      ['all', 'Все'], ['открыта', 'Открыты'], ['выиграна', 'Выиграны'], ['проиграна', 'Проиграны']
    ];
    statuses.forEach(([val, label]) => {
      const n = val === 'all' ? list.length : list.filter((d) => d.status === val).length;
      const b = h('button', { class: 'filter-btn' + (dealFilter === val ? ' active' : ''), type: 'button', 'aria-pressed': dealFilter === val ? 'true' : 'false', onclick: () => { dealFilter = val; renderView(); } },
        h('span', { text: label }),
        h('span', { class: 'n', text: String(n) })
      );
      filters.appendChild(b);
    });
    filters.appendChild(h('span', { class: 'filter-sep' }));
    const toggle = h('button', {
      class: 'toggle-btn', type: 'button', 'aria-pressed': findingsOnly ? 'true' : 'false',
      onclick: () => { findingsOnly = !findingsOnly; renderView(); }
    },
      h('span', { class: 'tick' }, svgIcon('check')),
      h('span', { text: 'Только из сводки' })
    );
    filters.appendChild(toggle);
    page.appendChild(filters);

    const rows = list.filter((d) => {
      if (dealFilter !== 'all' && d.status !== dealFilter) return false;
      if (findingsOnly && !fset.has(String(d.id))) return false;
      return true;
    });
    if (!rows.length) {
      const clearBtn = h('button', { class: 'btn btn-soft', type: 'button', text: 'Сбросить фильтр', onclick: () => { dealFilter = 'all'; findingsOnly = false; renderView(); } });
      page.appendChild(h('div', { class: 'empty-state' },
        h('span', { class: 'empty-ico' }, svgIcon('deals')),
        h('div', { class: 'empty-title', text: 'Под этот фильтр сделок нет' }),
        h('div', { class: 'empty-text', text: 'Снимите фильтр или выберите другой статус.' }),
        clearBtn
      ));
      return page;
    }

    const table = h('div', { class: 'deal-list', role: 'table', 'aria-label': 'Список сделок' });
    const head = h('div', { class: 'drow drow-head', role: 'row' },
      h('span', { class: 'd-id', text: 'ID' }),
      h('span', { class: 'd-company', text: 'Компания и фраза из обращения' }),
      h('span', { class: 'd-ad', text: 'Объявл.' }),
      h('span', { class: 'd-status', text: 'Статус' }),
      h('span', { class: 'd-amount', text: 'Сумма' }),
      h('span', { class: 'd-owner', text: 'Ответств.' })
    );
    table.appendChild(head);
    rows.forEach((d) => {
      const btn = h('button', { class: 'drow', type: 'button', role: 'row', title: 'Открыть сделку ' + d.id, onclick: () => openModal({ type: 'deal', id: String(d.id) }) });
      const idCell = h('span', { class: 'd-id' });
      if (fset.has(String(d.id))) idCell.appendChild(h('span', { class: 'fdot', title: 'Прямое ожидание из сводки' }));
      idCell.appendChild(h('span', { text: d.id || '—' }));
      btn.appendChild(idCell);
      const comp = h('span', { class: 'd-company' });
      comp.appendChild(h('span', { class: 'd-company-name', text: d.company || '—' }));
      comp.appendChild(h('span', { class: 'd-company-quote', text: d.text || '' }));
      btn.appendChild(comp);
      btn.appendChild(h('span', { class: 'd-ad', text: d.ad || '—' }));
      const stWrap = h('span', { class: 'd-status' });
      stWrap.appendChild(dealStatusChip(d.status));
      btn.appendChild(stWrap);
      btn.appendChild(h('span', { class: 'd-amount' + (d.status !== 'открыта' ? ' closed' : ''), text: money(d.amount) }));
      btn.appendChild(h('span', { class: 'd-owner', text: d.owner || '—' }));
      table.appendChild(btn);
    });
    page.appendChild(table);
    return page;
  }

  function tasksView() {
    const page = h('div', { class: 'page' });
    page.appendChild(h('div', { class: 'page-head' },
      h('div', null,
        h('h2', { class: 'page-title', text: 'Поручения' }),
        h('p', { class: 'page-sub', text: 'Черновик плана, подтверждение и статусы задач. Внешних отправок и публикаций нет.' })
      )
    ));
    const hasPlan = !!(S.plan && Array.isArray(S.plan.items));
    const list = tasks();
    if (hasPlan) {
      page.appendChild(h('div', { class: 'section-label' }, h('span', { text: 'Ждёт подтверждения' }), h('span', { class: 'count', text: 'только текущая версия плана' })));
      const card = planCard(S.plan.items, true, null);
      if (card) page.appendChild(card);
    }
    if (list.length) {
      page.appendChild(h('div', { class: 'section-label' },
        h('span', { text: 'Задачи' }),
        h('span', { class: 'count', text: String(list.length) + ' ' + plural(list.length, ['задача', 'задачи', 'задач']) })
      ));
      page.appendChild(tasksBlock(list, { title: 'Реестр задач' }));
    }
    if (!hasPlan && !list.length) {
      const btn = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => { setView('dialog'); viewEl.scrollTop = viewEl.scrollHeight; } },
        svgIcon('chat'), h('span', { text: 'Перейти к диалогу' }));
      page.appendChild(h('div', { class: 'empty-state' },
        h('span', { class: 'empty-ico' }, svgIcon('tasks')),
        h('div', { class: 'empty-title', text: 'Поручений пока нет' }),
        h('div', { class: 'empty-text', text: 'Сводка уже ждёт в диалоге. Подготовьте поручения из неё — план появится здесь и в диалоге до записи.' }),
        btn
      ));
    }
    return page;
  }

  function calloutBlock(kind, title, sub) {
    const cls = kind === 'ok' ? 'ok' : 'cinn';
    const box = h('div', { class: 'callout ' + cls, role: kind === 'ok' ? 'status' : 'note' });
    box.appendChild(svgIcon(kind === 'ok' ? 'check' : 'alert'));
    const txt = h('div');
    txt.appendChild(h('div', { class: 'callout-title', text: title }));
    if (sub) txt.appendChild(h('div', { class: 'callout-sub', text: sub }));
    box.appendChild(txt);
    return box;
  }

  function kbView() {
    const page = h('div', { class: 'page' });
    page.appendChild(h('div', { class: 'page-head' },
      h('div', null,
        h('h2', { class: 'page-title', text: 'База знаний' }),
        h('p', { class: 'page-sub', text: 'Документы, по которым сверяются ответы. Правка текста сразу пересчитывает сводку и суммы.' })
      )
    ));

    const adA = primaryAd();
    const adB = ads().find((a) => a.id !== (adA && adA.id)) || null;
    if (S.conflict) {
      page.appendChild(calloutBlock('cinn',
        'Объявление ' + (adA ? adA.id : 'A17') + ' расходится с регламентом ' + ruleRef(),
        'В объявлении обещано больше, чем разрешает правило. Исправьте текст — конфликт и сводка пересчитаются.'));
    } else {
      page.appendChild(calloutBlock('ok', 'Противоречий не найдено',
        'Объявление согласовано с регламентом. Изменения текста пересчитывают сводку.'));
    }

    const grid = h('div', { class: 'kb-grid' });
    const kbAdCard = (ad) => {
      const card = h('div', { class: 'kb-card' });
      const fset = new Set(findings());
      const total = dealsOfAd(String(ad.id)).length;
      const fc = dealsOfAd(String(ad.id)).filter((d) => fset.has(String(d.id))).length;
      card.appendChild(h('div', { class: 'kb-card-head' },
        h('span', { class: 'kb-card-name' }, svgIcon('megaphone'), h('span', { text: 'Объявление ' + (ad.id || '') })),
        h('span', { class: 'chip ' + (fc ? 'chip-cinn' : 'chip-ok'), text: fc ? fc + ' из ' + total + ' в сводке' : 'без замечаний' })
      ));
      const p = h('div', { class: 'kb-text' });
      appendHighlighted(p, String(ad.text || ''), AD_HL);
      card.appendChild(p);
      card.appendChild(h('div', { class: 'kb-card-foot' },
        h('span', { class: 'kb-meta', text: total + ' ' + plural(total, ['обращение', 'обращения', 'обращений']) }),
        h('button', { class: 'btn btn-soft', type: 'button', onclick: () => openModal({ type: 'source', ref: String(ad.id), edit: true }) },
          svgIcon('edit'), h('span', { text: 'Изменить' }))
      ));
      return card;
    };
    ads().forEach((ad) => { if (ad) grid.appendChild(kbAdCard(ad)); });

    const ruleCard = h('div', { class: 'kb-card' });
    const rn = findings().length;
    ruleCard.appendChild(h('div', { class: 'kb-card-head' },
      h('span', { class: 'kb-card-name' }, svgIcon('doc'), h('span', { text: 'Регламент ' + ruleRef() })),
      h('span', { class: 'chip', text: rn ? rn + ' ' + plural(rn, ['находка', 'находки', 'находок']) : 'без находок' })
    ));
    const rp = h('div', { class: 'kb-text' });
    appendHighlighted(rp, String(S.rule || 'Текст регламента не задан.'), RULE_HL);
    ruleCard.appendChild(rp);
    ruleCard.appendChild(h('div', { class: 'kb-card-foot' },
      h('span', { class: 'kb-meta', text: 'Общая база · одна действующая редакция' }),
      h('button', { class: 'btn btn-soft', type: 'button', onclick: () => openModal({ type: 'source', ref: ruleRef(), edit: true }) },
        svgIcon('edit'), h('span', { text: 'Изменить' }))
    ));
    grid.appendChild(ruleCard);

    const draftsCard = h('div', { class: 'kb-card', style: 'grid-column: 1 / -1' });
    const sales = (S.drafts && S.drafts.sales) || '';
    const mkt = (S.drafts && S.drafts.marketing) || '';
    draftsCard.appendChild(h('div', { class: 'kb-card-head' },
      h('span', { class: 'kb-card-name' }, svgIcon('edit'), h('span', { text: 'Черновики' })),
      h('span', { class: 'chip chip-warn', text: 'не отправлено' })
    ));
    if (sales || mkt) {
      const wrap = h('div', { class: 'kb-drafts' });
      if (sales) wrap.appendChild(h('div', { class: 'kb-draft' },
        h('div', { class: 'kb-draft-label' }, h('span', { text: 'Письмо покупателю' }), h('span', { class: 'kb-meta', text: 'Продажи · Анна' })),
        h('div', { class: 'kb-draft-text', text: sales })
      ));
      if (mkt) wrap.appendChild(h('div', { class: 'kb-draft' },
        h('div', { class: 'kb-draft-label' }, h('span', { text: 'Правка объявления' }), h('span', { class: 'kb-meta', text: 'Маркетинг · Илья' })),
        h('div', { class: 'kb-draft-text', text: mkt })
      ));
      draftsCard.appendChild(wrap);
    } else {
      draftsCard.appendChild(h('div', { class: 'kb-meta', text: 'Черновики ещё не подготовлены. Они появятся после плана поручений.' }));
    }
    draftsCard.appendChild(h('div', { class: 'kb-card-foot' },
      h('span', { class: 'kb-meta', text: 'Тексты ждут проверки: ничего не отправлено и не опубликовано.' }),
      (sales || mkt) ? h('button', { class: 'btn btn-soft', type: 'button', onclick: () => openModal({ type: 'drafts' }) },
        svgIcon('edit'), h('span', { text: 'Открыть черновики' })) : null
    ));
    grid.appendChild(draftsCard);
    page.appendChild(grid);
    return page;
  }

  function logView() {
    const page = h('div', { class: 'page' });
    page.appendChild(h('div', { class: 'page-head' },
      h('div', null,
        h('h2', { class: 'page-title', text: 'Журнал' }),
        h('p', { class: 'page-sub', text: 'Что происходило в стенде. Время московское, демо-пятница.' })
      )
    ));
    const entries = (S.log || []).filter((e) => e && (e.text || e.time));
    if (!entries.length) {
      page.appendChild(h('div', { class: 'empty-state' },
        h('span', { class: 'empty-ico' }, svgIcon('log')),
        h('div', { class: 'empty-title', text: 'Записей пока нет' }),
        h('div', { class: 'empty-text', text: 'Первые события появятся после вопросов, плана и подтверждения.' })
      ));
      return page;
    }
    let ordered = entries.slice();
    if (ordered.length > 1) {
      const first = timeMin(ordered[0].time), last = timeMin(ordered[ordered.length - 1].time);
      if (first <= last) ordered.reverse();
    }
    const listEl = h('div', { class: 'log-list' });
    ordered.forEach((e) => {
      listEl.appendChild(h('div', { class: 'log-row' },
        h('span', { class: 'log-time', text: e.time || '—' }),
        h('span', { class: 'log-dot', 'aria-hidden': 'true' }),
        h('span', { class: 'log-text', text: e.text || '' })
      ));
    });
    page.appendChild(listEl);
    return page;
  }

  /* ============ Инспектор источников ============ */
  function renderInspector() {
    const body = $id('inspBody');
    const chipWrap = $id('inspChip');
    if (!body) return;
    clear(body);
    if (chipWrap) clear(chipWrap);
    if (!S) {
      body.appendChild(h('div', { class: 'insp-empty', text: loading ? 'Загружаем источники…' : 'Источники появятся после загрузки состояния.' }));
      return;
    }
    if (chipWrap) {
      chipWrap.appendChild(h('span', { class: 'chip chip-dot ' + (S.conflict ? 'chip-cinn' : 'chip-ok'), text: S.conflict ? 'расхождение' : 'согласовано' }));
    }

    const list = ads();
    let thumbUsed = false;
    list.forEach((ad) => {
      if (!ad) return;
      const primary = !thumbUsed && (ad.id === primaryAdId() || list.length === 1);
      if (primary) thumbUsed = true;
      body.appendChild(adSrcCard(ad, primary));
      if (primary && S.conflict) {
        body.appendChild(h('div', { class: 'insp-note insp-warn' }, h('span', { text: 'Объявление ' + ad.id + ' расходится с регламентом ' + ruleRef() + '. Откройте текст, чтобы исправить.' })));
      }
    });

    const hasRule = typeof S.rule === 'string' && S.rule.length >= 0;
    if (hasRule) body.appendChild(ruleSrcCard());

    const sales = (S.drafts && S.drafts.sales) || '';
    const mkt = (S.drafts && S.drafts.marketing) || '';
    const draftBlock = h('div', { class: 'insp-block' });
    draftBlock.appendChild(h('div', { class: 'insp-block-title' }, h('span', { text: 'Черновики' }), h('span', { text: (sales || mkt) ? 'не отправлено' : '' })));
    if (sales || mkt) {
      if (sales) draftBlock.appendChild(srcDraftBtn('Письмо покупателю', 'Продажи · Анна', sales, 'sales'));
      if (mkt) draftBlock.appendChild(srcDraftBtn('Правка объявления', 'Маркетинг · Илья', mkt, 'marketing'));
    } else {
      draftBlock.appendChild(h('div', { class: 'insp-empty', text: 'Черновики появятся после плана. Пока ничего не отправлено.' }));
    }
    body.appendChild(draftBlock);

    const tlist = tasks();
    if (tlist.length) {
      const tb = h('div', { class: 'insp-block' });
      tb.appendChild(h('div', { class: 'insp-block-title' }, h('span', { text: 'Поручения' }), h('span', { text: String(tlist.length) })));
      const wrap = h('div', { class: 'insp-tasks' });
      tlist.forEach((t) => {
        const btn = h('button', { class: 'insp-task', type: 'button', title: 'Открыть раздел «Поручения»', onclick: () => setView('tasks') });
        btn.appendChild(h('span', { class: 'insp-task-title', text: t.title || 'Задача' }));
        btn.appendChild(taskStatusChip(t.status));
        wrap.appendChild(btn);
      });
      tb.appendChild(wrap);
      body.appendChild(tb);
    }
  }

  function adSrcCard(ad, withThumb) {
    const btn = h('button', {
      class: 'src-card' + (withThumb ? '' : ' compact'), type: 'button',
      title: 'Открыть объявление ' + ad.id,
      onclick: () => openModal({ type: 'source', ref: String(ad.id) })
    });
    if (withThumb) {
      const thumb = h('span', { class: 'src-thumb', 'aria-hidden': 'true' });
      const art = rackNode();
      if (art) thumb.appendChild(art);
      btn.appendChild(thumb);
    }
    const b = h('span', { class: 'src-body' });
    const name = h('span', { class: 'src-name' });
    name.appendChild(svgIcon('megaphone'));
    name.appendChild(h('span', { text: 'Объявление ' + ad.id }));
    name.appendChild(svgIcon('chevronRight', 'open-ico'));
    b.appendChild(name);
    const text = h('span', { class: 'src-text' + (withThumb ? '' : ' clamp') });
    appendHighlighted(text, String(ad.text || ''), AD_HL);
    b.appendChild(text);
    btn.appendChild(b);
    return btn;
  }

  function ruleSrcCard() {
    const btn = h('button', {
      class: 'src-card compact', type: 'button',
      title: 'Открыть регламент ' + ruleRef(),
      onclick: () => openModal({ type: 'source', ref: ruleRef() })
    });
    const b = h('span', { class: 'src-body' });
    const name = h('span', { class: 'src-name' });
    name.appendChild(svgIcon('doc'));
    name.appendChild(h('span', { text: 'Регламент ' + ruleRef() }));
    name.appendChild(svgIcon('chevronRight', 'open-ico'));
    b.appendChild(name);
    const text = h('span', { class: 'src-text' });
    appendHighlighted(text, String(S.rule || 'Текст регламента не задан.'), RULE_HL);
    b.appendChild(text);
    btn.appendChild(b);
    return btn;
  }

  function srcDraftBtn(title, who, text, which) {
    const btn = h('button', {
      class: 'src-draft-btn', type: 'button', title: 'Открыть черновики',
      onclick: () => openModal({ type: 'drafts', focus: which })
    });
    btn.appendChild(h('span', { class: 'src-draft-top' },
      svgIcon('edit'),
      h('span', { text: title }),
      h('span', { class: 'who', text: who })
    ));
    btn.appendChild(h('span', { class: 'src-draft-text', text: text }));
    return btn;
  }

  function appendHighlighted(parent, text, regex) {
    const src = String(text == null ? '' : text);
    const rx = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
    let last = 0, m;
    while ((m = rx.exec(src)) !== null) {
      if (m[0].length === 0) { rx.lastIndex++; continue; }
      if (m.index > last) parent.appendChild(document.createTextNode(src.slice(last, m.index)));
      const mark = document.createElement('mark');
      mark.textContent = m[0];
      parent.appendChild(mark);
      last = m.index + m[0].length;
    }
    if (last < src.length) parent.appendChild(document.createTextNode(src.slice(last)));
  }

  /* ============ Модальные окна ============ */
  function openModal(m) {
    modal = m;
    renderModal();
  }
  function closeModal() {
    modal = null;
    renderModal();
  }
  function closeModalIfGone() {
    if (modal && (!S || loadError)) modal = null;
  }
  function openRef(ref) {
    const r = String(ref == null ? '' : ref).trim();
    if (!r) return;
    if (getDeal(r)) { openModal({ type: 'deal', id: r }); return; }
    openModal({ type: 'source', ref: r });
  }
  function ruleRefOf(r) {
    const m = /^r\d+$/i.exec(String(r || '').trim());
    return m ? String(r).trim().toUpperCase() : ruleRef();
  }
  function resolveSource(ref) {
    const r = String(ref == null ? '' : ref).trim();
    const ad = getAd(r);
    if (ad) return { kind: 'ad', id: String(ad.id), ad: ad, text: String(ad.text || '') };
    return { kind: 'rule', id: ruleRefOf(r), text: String((S && S.rule) || '') };
  }

  function bindSave(ta, btn, initial) {
    const sync = () => { btn.disabled = busy || !ta.value.trim() || ta.value.trim() === String(initial == null ? '' : initial).trim(); };
    ta.addEventListener('input', sync);
    sync();
  }

  function editBlock(label, who, value, placeholder, saveLabel, getRef, okMsg) {
    const wrap = h('div', { class: 'edit-block' });
    const lab = h('div', { class: 'edit-label' });
    lab.appendChild(svgIcon('edit'));
    lab.appendChild(h('span', { text: label }));
    if (who) lab.appendChild(h('span', { class: 'who', text: who }));
    wrap.appendChild(lab);
    const ta = h('textarea', { class: 'edit-area', placeholder: placeholder || '', 'aria-label': label });
    ta.value = String(value == null ? '' : value);
    wrap.appendChild(ta);
    const row = h('div', { class: 'edit-row' });
    row.appendChild(h('span', { class: 'edit-hint', text: getRef().startsWith('draft:') ? 'Сохранится только локальный черновик.' : 'После сохранения движок пересчитает сводку по правилам.' }));
    const btn = h('button', {
      class: 'btn btn-primary', type: 'button',
      onclick: async () => {
        const text = ta.value.trim();
        if (!text) { toast('Текст не может быть пустым.', 'error'); return; }
        const ok = await sendAction('edit', { ref: getRef(), text: text });
        if (ok) { closeModal(); toast(okMsg, 'success'); }
      }
    }, svgIcon('check'), h('span', { text: saveLabel }));
    row.appendChild(btn);
    wrap.appendChild(row);
    bindSave(ta, btn, value);
    return { node: wrap, ta: ta, btn: btn };
  }

  function docList(list, onOpen) {
    const wrap = h('div', { class: 'doc-list' });
    if (!list.length) {
      wrap.appendChild(h('div', { class: 'empty-inline', text: 'Обращений нет.' }));
      return wrap;
    }
    list.forEach((d) => {
      const btn = h('button', {
        class: 'doc-row', type: 'button', title: 'Открыть сделку ' + d.id,
        onclick: () => (onOpen ? onOpen(d) : openModal({ type: 'deal', id: String(d.id) }))
      });
      btn.appendChild(h('span', { class: 'd-id', text: d.id || '—' }));
      const main = h('span', { class: 'doc-row-main' });
      main.appendChild(h('b', { text: d.company || d.id || '—' }));
      main.appendChild(h('span', { text: d.text || '' }));
      btn.appendChild(main);
      btn.appendChild(h('span', { class: 'd-amount doc-row-amount' + (d.status !== 'открыта' ? ' closed' : ''), text: money(d.amount) }));
      btn.appendChild(dealStatusChip(d.status));
      wrap.appendChild(btn);
    });
    return wrap;
  }

  function miniSection(iconName, label, contentNode) {
    const sec = h('div', { class: 'edit-block' });
    const lab = h('div', { class: 'edit-label' });
    lab.appendChild(svgIcon(iconName));
    lab.appendChild(h('span', { text: label }));
    sec.appendChild(lab);
    sec.appendChild(contentNode);
    return sec;
  }

  function highlightedText(text, regex, cls) {
    const p = h('div', { class: cls || 'doc-text' });
    appendHighlighted(p, String(text || ''), regex);
    return p;
  }

  function buildModal(m) {
    if(m.type==='agent'){
      const body = [
        ['В работе', 'Сопоставляю выводы отделов и веду поручения. Новые задачи появляются только после подтверждения руководителя.', 'Реестр', 'Поручений в реестре — '+S.tasks.length+'. Просрочено — '+S.tasks.filter(t=>t.status==='Просрочено').length+'.'],
        ['Объявление A17',getAd('A17').text, 'Основание · R4',S.rule,'Предлагаемая редакция',S.drafts.marketing||'Нет правок'],
        ['Обращения за неделю',deals().length+' в работе. В сводке — '+(findings().join(', ')||'нет совпадений')+'.','Сумма открытых сделок в сводке',money(S.risk),'Черновик ответа',S.drafts.sales||'Нет черновика']
      ][m.i];
      return {title:m.title,sub:S.model,body:body.flatMap((v,j)=>j%2?[]:[miniSection('doc',v,h('div',{class:'doc-text',text:body[j+1]}))]),
       foot:[h('button',{class:'btn btn-primary',type:'button',text:['Открыть поручения','Открыть базу знаний','Перейти к сделкам'][m.i],onclick:()=>{closeModal();setView(['tasks','kb','deals'][m.i])}})]};
    }
    if (m.type === 'confirmReset') {
      return {
        title: 'Сбросить демо?',
        sub: 'Действие вернёт стенд к исходному состоянию.',
        body: [h('div', { class: 'doc-text', text: 'Состояние вернётся к пятнице, 12:00. Поручения, задачи, правки и журнал очистятся. Это действие нельзя отменить.' })],
        foot: [
          h('button', { class: 'btn btn-ghost', type: 'button', text: 'Оставить как есть', onclick: closeModal }),
          h('button', {
            class: 'btn btn-danger', type: 'button',
            onclick: async () => {
              const ok = await sendAction('reset');
              if (ok) {
                toast('Демо сброшено к пятнице, 12:00.', 'success');
                closeModal();
                view = 'dialog';
                closeDrawers();
                renderNav();
                renderComposer();
                renderView();
                viewEl.scrollTop = 0;
              }
            }
          }, svgIcon('reset'), h('span', { text: 'Сбросить' }))
        ]
      };
    }

    if (m.type === 'source') {
      const src = resolveSource(m.ref);
      if (src.kind === 'ad') {
        const ad = src.ad;
        const list = dealsOfAd(src.id);
        const fset = new Set(findings());
        const fc = list.filter((d) => fset.has(String(d.id))).length;
        const art = h('div', { class: 'doc-art' });
        const rk = rackNode();
        if (rk) art.appendChild(rk);
        const eb = editBlock('Текст объявления', 'редакция, которую видят покупатели', src.text, 'Текст объявления', 'Сохранить объявление', () => src.id, 'Объявление сохранено, сводка пересчитана.');
        return {
          title: 'Объявление ' + src.id,
          sub: list.length + ' ' + plural(list.length, ['обращение', 'обращения', 'обращений']) + ' · ' + fc + ' с прямым ожиданием',
          wide: true,
          body: [art, highlightedText(src.text, AD_HL, 'doc-text'), eb.node],
          foot: [
            h('span', { class: 'grow', text: 'Сейчас в сводке: находок ' + findings().length + ', сумма ' + money(S.risk) + '.' }),
            h('button', { class: 'btn btn-soft', type: 'button', onclick: () => openModal({ type: 'campaign', ad: src.id }) }, svgIcon('deals'), h('span', { text: 'Показать обращения' })),
            h('button', { class: 'btn btn-ghost', type: 'button', text: 'Закрыть', onclick: closeModal })
          ],
          focus: m.edit ? '.edit-area' : null
        };
      }
      const eb = editBlock('Текст регламента', 'общий для всех отделов', src.text, 'Текст регламента', 'Сохранить регламент', () => src.id, 'Регламент сохранён, сводка пересчитана.');
      return {
        title: 'Регламент ' + src.id,
        sub: 'Общая база · одна действующая редакция',
        wide: true,
        body: [highlightedText(src.text || 'Текст регламента не задан.', RULE_HL, 'doc-text'), eb.node],
        foot: [
          h('span', { class: 'grow', text: 'Сейчас в сводке: находок ' + findings().length + ', сумма ' + money(S.risk) + '.' }),
          h('button', { class: 'btn btn-soft', type: 'button', onclick: () => openModal({ type: 'source', ref: primaryAdId() }) }, svgIcon('megaphone'), h('span', { text: 'Объявление ' + primaryAdId() })),
          h('button', { class: 'btn btn-ghost', type: 'button', text: 'Закрыть', onclick: closeModal })
        ],
        focus: m.edit ? '.edit-area' : null
      };
    }

    if (m.type === 'drafts') {
      const sales = (S.drafts && S.drafts.sales) || '';
      const mkt = (S.drafts && S.drafts.marketing) || '';
      const b1 = editBlock('Письмо покупателю', 'Продажи · Анна', sales, 'Черновик ещё не подготовлен', 'Сохранить письмо', () => 'draft:sales', 'Черновик сохранён. Письмо не отправлено.');
      const b2 = editBlock('Правка объявления', 'Маркетинг · Илья', mkt, 'Черновик ещё не подготовлен', 'Сохранить правку', () => 'draft:marketing', 'Черновик сохранён. Объявление не изменилось.');
      return {
        title: 'Черновики',
        sub: 'Тексты ждут проверки: ничего не отправлено и не опубликовано.',
        wide: true,
        body: [b1.node, b2.node],
        foot: [
          h('span', { class: 'grow', text: 'Письмо привязано к ' + salesDraftRef() + ', правка — к объявлению ' + primaryAdId() + '.' }),
          h('button', { class: 'btn btn-ghost', type: 'button', text: 'Закрыть', onclick: closeModal })
        ],
        focus: m.focus === 'marketing' ? '.modal-body .edit-block:nth-child(2) textarea' : '.edit-area'
      };
    }

    if (m.type === 'campaign') {
      const ad = getAd(m.ad);
      const list = dealsOfAd(m.ad);
      const fset = new Set(findings());
      const fc = list.filter((d) => fset.has(String(d.id))).length;
      const body = [];
      if (ad) body.push(highlightedText(ad.text || '', AD_HL, 'doc-text'));
      body.push(docList(list));
      const foot = [];
      if (ad) foot.push(h('button', { class: 'btn btn-soft', type: 'button', onclick: () => openModal({ type: 'source', ref: String(ad.id) }) }, svgIcon('megaphone'), h('span', { text: 'Открыть объявление' })));
      foot.push(h('button', { class: 'btn btn-ghost', type: 'button', text: 'Закрыть', onclick: closeModal }));
      return {
        title: 'Кампания ' + m.ad,
        sub: list.length + ' ' + plural(list.length, ['обращение', 'обращения', 'обращений']) + ' · ' + fc + ' с прямым ожиданием',
        body: body,
        foot: foot
      };
    }

    if (m.type === 'findings') {
      const list = findingDeals();
      const foot = [
        h('button', { class: 'btn btn-soft', type: 'button', onclick: () => { closeModal(); dealFilter = 'all'; findingsOnly = true; setView('deals'); } }, svgIcon('deals'), h('span', { text: 'Показать в «Сделках»' })),
        h('button', { class: 'btn btn-ghost', type: 'button', text: 'Закрыть', onclick: closeModal })
      ];
      return {
        title: 'Прямые ожидания из сводки',
        sub: list.length + ' из ' + deals().length + ' обращений · открытые на ' + money(S.risk),
        body: [h('div', { class: 'doc-text', text: 'Обращения, где покупатель прямо ждёт обещанное из объявления. Остальные видели текст, но их ожидание не подтверждено цитатой.' }), docList(list)],
        foot: foot
      };
    }

    if (m.type === 'opendeals') {
      const list = openFindingDeals();
      const sum = list.reduce((a, d) => a + (Number(d.amount) || 0), 0);
      return {
        title: 'Открытые сделки',
        sub: list.length + ' ' + plural(list.length, ['сделка', 'сделки', 'сделок']) + ' · потенциальная стоимость',
        body: [
          docList(list),
          h('div', { class: 'total-row' }, h('span', { text: 'Итого по выборке' }), h('span', { class: 'sum', text: money(sum) }))
        ],
        foot: [
          h('button', { class: 'btn btn-soft', type: 'button', onclick: () => { closeModal(); dealFilter = 'открыта'; findingsOnly = true; setView('deals'); } }, svgIcon('deals'), h('span', { text: 'Показать в «Сделках»' })),
          h('button', { class: 'btn btn-ghost', type: 'button', text: 'Закрыть', onclick: closeModal })
        ]
      };
    }

    if (m.type === 'deal') {
      const d = getDeal(m.id);
      if (!d) {
        return {
          title: 'Сделка не найдена',
          sub: 'Возможно, состояние стенда обновилось.',
          body: [h('div', { class: 'doc-text', text: 'Сделка ' + m.id + ' отсутствует в текущем состоянии.' })],
          foot: [h('button', { class: 'btn btn-ghost', type: 'button', text: 'Закрыть', onclick: closeModal })]
        };
      }
      const isFinding = findings().includes(String(d.id));
      const body = [];
      body.push(h('div', { class: 'quote-block', text: d.text || 'Фраза из обращения не указана.' }));

      const meta = h('div', { class: 'meta-grid' });
      const cell = (key, valNode) => h('div', { class: 'meta-cell' }, h('span', { class: 'meta-key', text: key }), h('span', { class: 'meta-val' }, valNode));
      meta.appendChild(cell('Сумма', document.createTextNode(money(d.amount))));
      meta.appendChild(cell('Статус', dealStatusChip(d.status)));
      meta.appendChild(cell('Ответственный', document.createTextNode(d.owner || 'не назначен')));
      meta.appendChild(cell('Срок ответа', document.createTextNode(d.due ? 'до ' + d.due : 'не назначен')));
      meta.appendChild(cell('Объявление', document.createTextNode(d.ad || '—')));
      meta.appendChild(cell('В сводке', h('span', { class: 'chip ' + (isFinding ? 'chip-cinn' : ''), text: isFinding ? 'прямое ожидание' : 'не отмечена' })));
      body.push(meta);
      body.push(editBlock('Обращение покупателя', 'демо', d.text, 'Новая фраза', 'Сохранить обращение', () => d.id, 'Сводка обновлена.').node);

      const ad = getAd(String(d.ad || ''));
      if (ad) body.push(miniSection('megaphone', 'Объявление ' + ad.id, highlightedText(ad.text || '', AD_HL, 'doc-text')));
      if (S.rule) body.push(miniSection('doc', 'Регламент ' + ruleRef(), highlightedText(S.rule, RULE_HL, 'doc-text')));

      const hasDrafts = !!((S.drafts && S.drafts.sales) || (S.drafts && S.drafts.marketing));
      if (isFinding && S.drafts && S.drafts.sales) {
        body.push(miniSection('edit', 'Черновик письма · Продажи', h('div', { class: 'quote-block', text: S.drafts.sales })));
      }

      const foot = [h('span', { class: 'grow', text: (d.status || '') + ' · ' + money(d.amount) + (isFinding ? ' · в сводке' : '') })];
      if (ad) foot.push(h('button', { class: 'btn btn-soft', type: 'button', onclick: () => openModal({ type: 'source', ref: String(ad.id) }) }, svgIcon('megaphone'), h('span', { text: 'Объявление' })));
      if (hasDrafts) foot.push(h('button', { class: 'btn btn-soft', type: 'button', onclick: () => openModal({ type: 'drafts' }) }, svgIcon('edit'), h('span', { text: 'Черновики' })));
      foot.push(h('button', { class: 'btn btn-ghost', type: 'button', text: 'Закрыть', onclick: closeModal }));
      return {
        title: d.id + ' · ' + (d.company || 'Сделка'),
        sub: (d.ad || '—') + ' · ' + (d.status || '—'),
        wide: true,
        body: body,
        foot: foot
      };
    }

    return null;
  }

  function renderModal() {
    const root = $id('modalRoot');
    if (!root) return;
    clear(root);
    if (!modal || !S) return;
    const def = buildModal(modal);
    if (!def) { modal = null; return; }
    const layer = h('div', { class: 'modal-layer' });
    layer.addEventListener('mousedown', (e) => { if (e.target === layer) closeModal(); });
    const dlg = h('div', {
      class: 'modal' + (def.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true',
      'aria-label': def.title, tabindex: '-1'
    });
    const head = h('div', { class: 'modal-head' });
    const headText = h('div', { class: 'modal-head-text' });
    headText.appendChild(h('div', { class: 'modal-title', text: def.title }));
    if (def.sub) headText.appendChild(h('div', { class: 'modal-sub', text: def.sub }));
    head.appendChild(headText);
    const x = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Закрыть окно', onclick: closeModal }, svgIcon('close'));
    head.appendChild(x);
    dlg.appendChild(head);
    const body = h('div', { class: 'modal-body' });
    (def.body || []).forEach((n) => { if (n) body.appendChild(n); });
    dlg.appendChild(body);
    if (def.foot && def.foot.length) {
      const foot = h('div', { class: 'modal-foot' });
      def.foot.forEach((n) => { if (n) foot.appendChild(n); });
      dlg.appendChild(foot);
    }
    layer.appendChild(dlg);
    root.appendChild(layer);
    let focusEl = null;
    if (def.focus) {
      try { focusEl = dlg.querySelector(def.focus); } catch (e) { focusEl = null; }
    }
    (focusEl || x).focus({ preventScroll: true });
  }

  /* ============ Шторки на узком экране ============ */
  function toggleDrawer(which, open) {
    const side = which === 'sidebar' ? $id('sidebar') : $id('inspector');
    const other = which === 'sidebar' ? $id('inspector') : $id('sidebar');
    if (open) other.classList.remove('open');
    side.classList.toggle('open', !!open);
    const anyOpen = $id('sidebar').classList.contains('open') || $id('inspector').classList.contains('open');
    $id('scrim').hidden = !anyOpen;
  }
  function closeDrawers() {
    $id('sidebar').classList.remove('open');
    $id('inspector').classList.remove('open');
    $id('scrim').hidden = true;
  }

  /* ============ Запуск ============ */
  function init() {
    document.querySelectorAll('.team-list li').forEach((el,i) => {
      el.tabIndex=0; el.setAttribute('role','button'); el.style.cursor='pointer';
      el.onclick=()=>{if(S){closeDrawers();openModal({type:'agent',i,title:el.querySelector('.member-name').textContent})}};
      el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click()}};
    });
    $id('menuBtn').addEventListener('click', () => toggleDrawer('sidebar', true));
    $id('sideClose').addEventListener('click', () => toggleDrawer('sidebar', false));
    $id('inspBtn').addEventListener('click', () => toggleDrawer('inspector', true));
    $id('inspClose').addEventListener('click', () => toggleDrawer('inspector', false));
    $id('scrim').addEventListener('click', closeDrawers);
    $id('advanceBtn').addEventListener('click', () => sendAction('advance'));
    $id('resetBtn').addEventListener('click', () => openModal({ type: 'confirmReset' }));

    const ta = $id('composerInput');
    $id('composerForm').addEventListener('submit', (e) => {
      e.preventDefault();
      sendAsk(ta.value);
    });
    ta.addEventListener('input', () => autoGrow(ta));
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendAsk(ta.value);
      }
    });
    $id('hints').addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('.hint') : null;
      if (!btn) return;
      sendAsk(btn.dataset.hint || btn.textContent || '');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (modal) closeModal();
        else closeDrawers();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 1020) closeDrawers();
    });
    loadState();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
