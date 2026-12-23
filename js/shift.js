(() => {
  'use strict';
  const root = document.getElementById('shift');
  if (!root) return;
  const q = (sel) => root.querySelector(sel);
  const log = q('[data-shift="log"]');
  const chips = q('[data-shift="chips"]');
  const form = q('.lform');
  const input = q('[data-shift="input"]');
  const sumEl = q('[data-shift="sum"]');
  const sumLive = q('[data-shift="sum-live"]');
  const priceLabel = q('.nprice .label');
  const nprice = q('.nprice');
  const nightLayer = q('.night');
  const morningLayer = q('.morning');
  const mTitle = q('[data-shift="morning-title"]');
  const oItem = q('[data-shift="order-item"]');
  const oQty = q('[data-shift="order-qty"]');
  const oDel = q('[data-shift="order-delivery"]');
  const oSum = q('[data-shift="order-sum"]');
  const timerEl = q('[data-shift="timer"]');
  const takeBtn = q('[data-shift="take"]');
  const restartBtn = q('[data-shift="restart"]');

  const RATES = { card: 6, flyer: 12 };
  const NAMES = { card: 'Визитки', flyer: 'Листовки' };
  const FORMS = { card: ['визитка', 'визитки', 'визиток'], flyer: ['листовка', 'листовки', 'листовок'] };
  const DELIVERY = 400;
  const MIN = 1, MAX = 5000;
  const GREETING = 'Типография закрыта, но я на смене. Что нужно напечатать и сколько? Например: «Нужно 200 визиток».';
  const START_CHIPS = [
    { label: '100 визиток', value: '100 визиток' },
    { label: '50 листовок', value: '50 листовок' }
  ];
  const rmq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(rmq && rmq.matches);
  const params = new URLSearchParams(location.search);
  const noAuto = params.get('noauto') === '1';

  const s = { product: null, qty: null, delivery: null, pending: null };
  let t0 = null, timerMs = 0, confirming = false, confirmSeq = 0;

  function plural(n, f) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return f[2];
    if (b > 1 && b < 5) return f[1];
    if (b === 1) return f[0];
    return f[2];
  }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0'); }
  function money(n) { return fmt(n) + '\u00A0\u20BD'; }
  function item(p, n) { return fmt(n) + ' ' + plural(n, FORMS[p]); }
  function base() { return s.qty * RATES[s.product]; }
  function total() { return base() + (s.delivery ? DELIVERY : 0); }
  function scrollLog() { layoutLog(); }
  function layoutLog() {
    if (!log) return;
    const small = window.innerWidth <= 820;
    const items = Array.prototype.slice.call(log.children);
    items.forEach((el) => el.classList.remove('is-faded'));
    if (root.getAttribute('data-state') !== 'night') return;
    const head = q('.nhead');
    const headBottom = head ? head.getBoundingClientRect().bottom : 0;
    const priceOn = !sumEl.hidden;
    for (let guard = 0; guard < items.length; guard++) {
      const vis = items.filter((el) => !el.classList.contains('is-faded'));
      if (vis.length <= 1) break;
      let bad;
      if (small) {
        if (priceOn) bad = nprice.getBoundingClientRect().top < Math.max(headBottom + 8, window.innerHeight * 0.37);
        else bad = vis[0].getBoundingClientRect().top < headBottom + 8;
      } else {
        bad = vis[0].getBoundingClientRect().top < 12;
      }
      if (!bad) break;
      vis[0].classList.add('is-faded');
    }
  }

  /* Крупная сумма: досчёт за 500 мс, data-value всегда расчётный */
  let sumRaf = 0, sumNow = 0, sumHas = false;
  function stopSum() { if (sumRaf) { cancelAnimationFrame(sumRaf); sumRaf = 0; } }
  function hideSum() {
    stopSum();
    sumHas = false;
    sumNow = 0;
    sumEl.hidden = true;
    sumEl.removeAttribute('data-value');
    sumEl.textContent = '';
    priceLabel.hidden = true;
    sumLive.textContent = '';
    root.classList.remove('has-sum');
    layoutLog();
  }
  function setSum(n, label) {
    stopSum();
    priceLabel.hidden = false;
    priceLabel.textContent = label;
    sumEl.hidden = false;
    sumEl.setAttribute('data-value', String(n));
    root.classList.add('has-sum');
    const from = sumHas ? sumNow : 0;
    sumHas = true;
    layoutLog();
    if (reduced() || from === n) {
      sumNow = n;
      sumEl.textContent = money(n);
      sumLive.textContent = label + ' ' + money(n);
      return;
    }
    const start = performance.now();
    function step(now) {
      const p = Math.min(1, (now - start) / 500);
      const k = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const v = Math.round(from + (n - from) * k);
      sumNow = v;
      sumEl.textContent = money(v);
      if (p < 1) {
        sumRaf = requestAnimationFrame(step);
      } else {
        sumRaf = 0;
        sumNow = n;
        sumEl.textContent = money(n);
        sumLive.textContent = label + ' ' + money(n);
      }
    }
    sumRaf = requestAnimationFrame(step);
  }

  function removeTyping() {
    const t = log.querySelector('.typing');
    if (t) t.remove();
    layoutLog();
  }
  function typingOn() {
    removeTyping();
    const t = document.createElement('div');
    t.className = 'typing';
    t.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 3; i++) t.appendChild(document.createElement('span'));
    log.appendChild(t);
    scrollLog();
  }
  function add(text, who) {
    const d = document.createElement('p');
    d.className = 'bubble ' + (who === 'user' ? 'client' : 'bot');
    d.textContent = text;
    log.appendChild(d);
    scrollLog();
    return d;
  }
  function setQuick(list) {
    const items = list || [];
    const cur = Array.prototype.slice.call(chips.children);
    while (cur.length > items.length) chips.removeChild(cur.pop());
    items.forEach((it, i) => {
      let b = cur[i];
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        chips.appendChild(b);
      }
      b.textContent = it.label;
      b.setAttribute('data-value', it.value);
      b.classList.toggle('is-primary', it.value === 'Подтвердить');
    });
    layoutLog();
  }
  function findChip(value) {
    return Array.prototype.find.call(chips.children, (b) => b.getAttribute('data-value') === value) || null;
  }
  /* Диалог: сценарий и тексты из cases-site/js/shift.js */
  function askDelivery() {
    s.delivery = null;
    s.pending = 'delivery';
    add(item(s.product, s.qty) + ' × ' + RATES[s.product] + ' ₽ = ' + money(base()) + '. Как получите: самовывоз или доставка (+' + DELIVERY + ' ₽)?', 'bot');
    setQuick([
      { label: 'Самовывоз', value: 'Самовывоз' },
      { label: 'Доставка +' + DELIVERY + ' ₽', value: 'Доставка' }
    ]);
    setSum(base(), 'Стоимость');
  }
  function askConfirm() {
    s.pending = 'confirm';
    const how = s.delivery ? 'Доставка +' + DELIVERY + ' ₽. ' : 'Самовывоз. ';
    const t = total();
    add(how + 'Итого: ' + money(t) + ' (' + item(s.product, s.qty) + '). Подтверждаете заказ?', 'bot');
    setQuick([
      { label: 'Подтвердить', value: 'Подтвердить' },
      { label: 'Начать заново', value: 'Начать заново' }
    ]);
    setSum(t, 'Итого');
  }
  function fillOrder() {
    oItem.textContent = s.product ? NAMES[s.product] : '';
    oQty.textContent = s.qty === null ? '' : String(s.qty);
    oDel.textContent = s.delivery ? 'Доставка' : 'Самовывоз';
    oSum.textContent = money(total());
  }
  function showTimer(ms) {
    const sec = Math.max(1, Math.round(ms / 1000));
    timerEl.setAttribute('data-ms', String(Math.round(ms)));
    timerEl.textContent = sec + '\u00A0' + plural(sec, ['секунда', 'секунды', 'секунд']);
  }
  function setState(state) {
    const morning = state === 'morning';
    root.setAttribute('data-state', state);
    if (morning) {
      morningLayer.removeAttribute('inert');
      morningLayer.setAttribute('aria-hidden', 'false');
      nightLayer.setAttribute('inert', '');
      nightLayer.setAttribute('aria-hidden', 'true');
    } else {
      nightLayer.removeAttribute('inert');
      nightLayer.setAttribute('aria-hidden', 'false');
      morningLayer.setAttribute('inert', '');
      morningLayer.setAttribute('aria-hidden', 'true');
    }
  }
  function focusMorning() {
    if (root.getAttribute('data-state') !== 'morning') return;
    try { mTitle.focus({ preventScroll: true }); } catch (e) { try { mTitle.focus(); } catch (e2) {} }
  }
  function enterMorning(auto) {
    confirming = false;
    if (auto) {
      timerEl.setAttribute('data-ms', '');
      timerEl.textContent = 'Теперь попробуйте сами';
      root.setAttribute('data-auto', 'done');
    } else {
      showTimer(timerMs);
    }
    setState('morning');
    if (auto) return;
    if (reduced()) { focusMorning(); return; }
    setTimeout(focusMorning, 900);
  }
  function confirmOrder(auto) {
    if (confirming || root.getAttribute('data-state') !== 'night') return;
    if (!s.product || s.qty === null) return;
    confirming = true;
    timerMs = t0 === null ? 0 : Math.max(0, performance.now() - t0);
    fillOrder();
    s.pending = null;
    if (reduced()) { enterMorning(auto); return; }
    const tok = ++confirmSeq;
    setTimeout(() => {
      if (tok === confirmSeq && confirming) enterMorning(auto);
    }, 350);
  }
  function resetDialog(withFocus) {
    confirmSeq++;
    confirming = false;
    stopSum();
    hideSum();
    removeTyping();
    log.textContent = '';
    add(GREETING, 'bot');
    s.product = null;
    s.qty = null;
    s.delivery = null;
    s.pending = null;
    setQuick(START_CHIPS);
    input.value = '';
    t0 = null;
    timerMs = 0;
    timerEl.setAttribute('data-ms', '');
    timerEl.textContent = '';
    oItem.textContent = '';
    oQty.textContent = '';
    oDel.textContent = '';
    oSum.textContent = '';
    takeBtn.textContent = 'Взять в работу';
    takeBtn.setAttribute('aria-pressed', 'false');
    takeBtn.classList.remove('is-taken');
    if (withFocus) {
      try { input.focus({ preventScroll: true }); } catch (e) { try { input.focus(); } catch (e2) {} }
    }
  }
  function parse(raw) {
    const t = raw.toLowerCase().replace(/ё/g, 'е').replace(/(^|\s)[аa]\d(?=\s|$)/g, ' ').replace(/(\d)\s+(?=\d)/g, '$1');
    let product = null;
    if (/визит[ко]/.test(t)) product = 'card';
    else if (/листов[ко]/.test(t)) product = 'flyer';
    const dec = /\d+[.,]\d+/.test(t);
    const m = t.match(/(?:^|\s)[-\u2212\u2013]\d+/) || t.match(/\d+/);
    const qty = m ? parseInt(m[0].trim().replace(/[\u2212\u2013]/, '-'), 10) : null;
    let delivery = null;
    if (/доставк/.test(t)) delivery = true;
    else if (/самовывоз/.test(t)) delivery = false;
    return { t, product, qty, dec, delivery };
  }
  function botReply(raw) {
    const p = parse(raw), t = p.t;
    if (/начать заново|^заново$|^сброс$|^сначала$/.test(t)) { resetDialog(false); return; }
    if (s.pending === 'delivery') {
      if (p.delivery === true) { s.delivery = true; askConfirm(); return; }
      if (p.delivery === false) { s.delivery = false; askConfirm(); return; }
    }
    if (s.pending === 'confirm' && /^(да|ага|подтверждаю|подтвердить|верно|ок|ok|yes)(\s|$|[!.,])/.test(t)) {
      confirmOrder(false);
      return;
    }
    if (p.dec) {
      if (p.product) s.product = p.product;
      s.pending = 'qty';
      add('Нужно целое число: от ' + MIN + ' до ' + MAX + ' штук. Сколько?', 'bot');
      return;
    }
    if (p.product) s.product = p.product;
    if (p.qty !== null) {
      if (p.qty < MIN || p.qty > MAX) {
        s.pending = 'qty';
        add('Можно от ' + MIN + ' до ' + MAX + ' штук за раз. Сколько нужно?', 'bot');
        return;
      }
      s.qty = p.qty;
    }
    if (!p.product && p.qty === null && p.delivery === null) {
      if (s.pending === 'confirm') {
        add('Напишите «Подтвердить» или «Начать заново», либо укажите новый заказ.', 'bot');
      } else if (!s.product && s.qty === null) {
        add('Не понял запрос. Что печатаем и сколько? Например: «200 визиток» или «50 листовок».', 'bot');
      } else if (!s.product) {
        add('Что печатаем: визитки или листовки?', 'bot');
      } else {
        add('Сколько штук? От ' + MIN + ' до ' + MAX + '.', 'bot');
      }
      return;
    }
    if (!s.product) { s.pending = 'product'; add('Что печатаем: визитки или листовки?', 'bot'); return; }
    if (s.qty === null) { s.pending = 'qty'; add('Сколько штук? От ' + MIN + ' до ' + MAX + '.', 'bot'); return; }
    if (p.delivery !== null) { s.delivery = p.delivery; askConfirm(); }
    else askDelivery();
  }
  function noteStart() {
    if (t0 === null && root.getAttribute('data-state') === 'night') t0 = performance.now();
  }
  function handle(text) {
    const raw = String(text || '').trim();
    if (!raw) return;
    add(raw, 'user');
    botReply(raw);
  }
  /* Автопоказ: один раз при видимости сцены от 45 процентов */
  const AUTO_TEXT = 'Нужно 200 визиток';
  let autoGen = 0, autoChip = null;
  const autoTimers = new Set();
  function clearAutoTimers() {
    autoTimers.forEach((id) => clearTimeout(id));
    autoTimers.clear();
  }
  function cancelAuto() {
    if (root.getAttribute('data-auto') !== 'run') return;
    autoGen++;
    clearAutoTimers();
    removeTyping();
    if (autoChip) autoChip.classList.remove('is-pressed');
    autoChip = null;
    input.value = '';
    if (root.getAttribute('data-state') === 'morning') {
      root.setAttribute('data-auto', 'done');
      return;
    }
    root.setAttribute('data-auto', 'off');
    resetDialog(false);
  }
  function finishAutoFail() {
    autoGen++;
    clearAutoTimers();
    removeTyping();
    autoChip = null;
    root.setAttribute('data-auto', 'off');
    resetDialog(false);
  }
  async function runAuto() {
    if (root.getAttribute('data-auto') !== 'idle' || reduced() || document.hidden || touched) return;
    root.setAttribute('data-auto', 'run');
    autoGen++;
    const gen = autoGen;
    function wait(ms) {
      return new Promise((resolve) => {
        const id = setTimeout(() => { autoTimers.delete(id); resolve(gen === autoGen); }, ms);
        autoTimers.add(id);
      });
    }
    async function typingWait(ms) {
      typingOn();
      const ok = await wait(ms);
      removeTyping();
      return ok;
    }
    if (!(await wait(450))) return;
    for (let i = 0; i < AUTO_TEXT.length; i++) {
      if (!(await wait(40 + (i % 5) * 5))) return;
      input.value += AUTO_TEXT[i];
    }
    if (!(await wait(320))) return;
    input.value = '';
    add(AUTO_TEXT, 'user');
    if (!(await typingWait(650))) return;
    botReply(AUTO_TEXT);
    if (!(await wait(1200))) return;
    let chip = findChip('Доставка');
    if (!chip) { finishAutoFail(); return; }
    autoChip = chip;
    chip.classList.add('is-pressed');
    if (!(await wait(260))) return;
    chip.classList.remove('is-pressed');
    autoChip = null;
    add('Доставка', 'user');
    if (!(await typingWait(650))) return;
    botReply('Доставка');
    if (!(await wait(1100))) return;
    chip = findChip('Подтвердить');
    if (!chip) { finishAutoFail(); return; }
    autoChip = chip;
    chip.classList.add('is-pressed');
    if (!(await wait(260))) return;
    chip.classList.remove('is-pressed');
    autoChip = null;
    confirmOrder(true);
  }

  /* События */
  let touched = false, ignoreClickUntil = 0;
  function markHuman() {
    touched = true;
    const a = root.getAttribute('data-auto');
    if (a === 'run') { ignoreClickUntil = performance.now() + 400; cancelAuto(); }
    else if (a === 'idle') root.setAttribute('data-auto', 'off');
  }
  ['pointerdown', 'focusin', 'input'].forEach((ev) => {
    root.addEventListener(ev, markHuman, true);
  });
  document.addEventListener('keydown', markHuman, true);

  chips.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!b || !chips.contains(b)) return;
    if (performance.now() < ignoreClickUntil) { e.preventDefault(); return; }
    const val = b.getAttribute('data-value') || b.textContent.trim();
    if (val === 'Начать заново') { resetDialog(false); return; }
    noteStart();
    handle(val);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value.trim();
    if (!v) {
      try { input.focus({ preventScroll: true }); } catch (err) {}
      return;
    }
    input.value = '';
    handle(v);
  });

  input.addEventListener('input', () => {
    if (root.getAttribute('data-auto') === 'run') return;
    if (input.value.length > 0 && root.getAttribute('data-state') === 'night') noteStart();
  });

  takeBtn.addEventListener('click', () => {
    takeBtn.textContent = 'В работе';
    takeBtn.setAttribute('aria-pressed', 'true');
    takeBtn.classList.add('is-taken');
  });

  restartBtn.addEventListener('click', () => {
    root.setAttribute('data-auto', 'off');
    setState('night');
    resetDialog(true);
  });

  function initAuto() {
    if (noAuto || reduced()) {
      root.setAttribute('data-auto', 'off');
      return;
    }
    root.setAttribute('data-auto', 'idle');
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      let hit = false;
      entries.forEach((en) => {
        if (en.isIntersecting && en.intersectionRatio >= 0.45) hit = true;
      });
      if (!hit) return;
      if (root.getAttribute('data-auto') !== 'idle' || reduced() || document.hidden || touched) return;
      io.disconnect();
      runAuto();
    }, { threshold: [0.45, 0.6, 1] });
    io.observe(root);
  }

  window.addEventListener('resize', layoutLog);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => layoutLog());
  resetDialog(false);
  initAuto();
})();
