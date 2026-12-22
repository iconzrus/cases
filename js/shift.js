(() => {
  'use strict';
  const root = document.getElementById('shift');
  if (!root) return;
  const log = root.querySelector('.sh-log');
  const quick = root.querySelector('.sh-quick');
  const form = root.querySelector('.sh-form');
  const input = root.querySelector('.sh-input');
  if (!log || !quick || !form || !input) return;
  const chat = root.querySelector('.sh-chat') || root;

  // big sum block between log and quick chips
  const sum = document.createElement('div');
  sum.className = 'sh-sum';
  sum.setAttribute('aria-hidden', 'true');
  sum.hidden = true;
  const sumL = document.createElement('span');
  sumL.className = 'sh-sum-l';
  const sumV = document.createElement('span');
  sumV.className = 'sh-sum-v';
  sum.appendChild(sumL);
  sum.appendChild(sumV);
  if (quick.parentNode) quick.parentNode.insertBefore(sum, quick);

  const rmq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(rmq && rmq.matches); }
  function lum(c) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  }
  try {
    const m = String(getComputedStyle(chat).backgroundColor).match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/);
    if (m && (m[4] === undefined || parseFloat(m[4]) >= 0.5)) {
      const bg = [+m[1], +m[2], +m[3]];
      const a = lum([193, 74, 32]), b = lum(bg);
      const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (cr < 3) sumV.style.color = '#f2f5f6';
    }
  } catch (e) {}

  const RATES = { card: 6, flyer: 12 };
  const FORMS = { card: ['визитка', 'визитки', 'визиток'], flyer: ['листовка', 'листовки', 'листовок'] };
  const DELIVERY = 400;
  const MIN = 1, MAX = 5000;
  const START_CHIPS = [
    { label: '100 визиток', value: '100 визиток' },
    { label: '50 листовок', value: '50 листовок' }
  ];
  const s = { product: null, qty: null, delivery: null, done: false, pending: null };
  const first = log.querySelector('.sh-msg--bot');
  const GREETING = first ? first.textContent : 'Типография закрыта, но я на смене. Что нужно напечатать и сколько? Например: «Нужно 200 визиток».';

  function plural(n, f) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return f[2];
    if (b > 1 && b < 5) return f[1];
    if (b === 1) return f[0];
    return f[2];
  }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0'); }
  function money(n) { return fmt(n) + '\u00A0₽'; }
  function item(p, n) { return fmt(n) + ' ' + plural(n, FORMS[p]); }
  function base() { return s.qty * RATES[s.product]; }
  function total() { return base() + (s.delivery ? DELIVERY : 0); }
  function scrollLog() { log.scrollTop = log.scrollHeight; }

  let sumRaf = 0, sumNow = null;
  function hideSum() {
    if (sumRaf) { cancelAnimationFrame(sumRaf); sumRaf = 0; }
    sum.hidden = true;
    sumNow = null;
    sumL.textContent = '';
    sumV.textContent = '';
  }
  function setSum(n, label) {
    sumL.textContent = label;
    if (sumRaf) { cancelAnimationFrame(sumRaf); sumRaf = 0; }
    const from = sum.hidden ? null : sumNow;
    sum.hidden = false;
    sumNow = n;
    if (from === null || reduced() || from === n) {
      sumV.textContent = money(n);
      scrollLog();
      return;
    }
    const t0 = performance.now();
    function step(now) {
      const p = Math.min(1, (now - t0) / 500);
      const k = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const v = Math.round(from + (n - from) * k);
      sumNow = v;
      sumV.textContent = money(v);
      if (p < 1) {
        sumRaf = requestAnimationFrame(step);
      } else {
        sumRaf = 0; sumNow = n; sumV.textContent = money(n);
      }
    }
    scrollLog();
    sumRaf = requestAnimationFrame(step);
  }

  function removeTyping() {
    const t = log.querySelector('.sh-typing');
    if (t) t.remove();
  }
  function typingOn() {
    removeTyping();
    const t = document.createElement('div');
    t.className = 'sh-typing';
    t.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 3; i++) t.appendChild(document.createElement('span'));
    log.appendChild(t);
    scrollLog();
  }

  function add(text, who) {
    const d = document.createElement('div');
    d.className = 'sh-msg sh-msg--' + (who === 'user' ? 'user' : 'bot');
    d.textContent = text;
    log.appendChild(d);
    scrollLog();
    return d;
  }
  function setQuick(list) {
    const items = list || [];
    const chips = Array.prototype.slice.call(quick.children);
    while (chips.length > items.length) quick.removeChild(chips.pop());
    items.forEach((q, i) => {
      let b = chips[i];
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'sh-chip';
        quick.appendChild(b);
      }
      b.textContent = q.label;
      b.setAttribute('data-sh-send', q.value);
    });
  }

  function askDelivery() {
    s.delivery = null;
    s.pending = 'delivery';
    const b = base();
    add(item(s.product, s.qty) + ' × ' + RATES[s.product] + ' ₽ = ' + money(b) + '. Как получите: самовывоз или доставка (+' + DELIVERY + ' ₽)?');
    setQuick([
      { label: 'Самовывоз', value: 'Самовывоз' },
      { label: 'Доставка +' + DELIVERY + ' ₽', value: 'Доставка' }
    ]);
    setSum(b, 'Стоимость');
  }
  function askConfirm() {
    s.pending = 'confirm';
    const how = s.delivery ? 'Доставка +' + DELIVERY + ' ₽. ' : 'Самовывоз. ';
    const t = total();
    add(how + 'Итого: ' + money(t) + ' (' + item(s.product, s.qty) + '). Подтверждаете заказ?');
    setQuick([
      { label: 'Подтвердить', value: 'Подтвердить' },
      { label: 'Начать заново', value: 'Начать заново' }
    ]);
    setSum(t, 'Итого');
  }
  function confirmOrder() {
    const n = 1000 + Math.floor(Math.random() * 9000);
    s.done = true;
    s.pending = null;
    add('Готово. Демо-заказ № ' + n + ': ' + item(s.product, s.qty) + ', ' +
      (s.delivery ? 'доставка' : 'самовывоз') + ', итог ' + money(total()) + '. Это демо: заявка никуда не отправляется.');
    setQuick([{ label: 'Начать заново', value: 'Начать заново' }]);
  }
  function reset(withFocus) {
    log.textContent = '';
    s.product = null; s.qty = null; s.delivery = null; s.done = false; s.pending = null;
    add(GREETING);
    setQuick(START_CHIPS);
    input.value = '';
    hideSum();
    if (withFocus !== false && document.activeElement !== input) {
      try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
    }
  }

  function parse(raw) {
    const t = raw.toLowerCase().replace(/ё/g, 'е').replace(/(^|\s)[аa]\d(?=\s|$)/g, ' ').replace(/(\d)\s+(?=\d)/g, '$1');
    let product = null;
    if (/визит[ко]/.test(t)) product = 'card';
    else if (/листов[ко]/.test(t)) product = 'flyer';
    const dec = /\d+[.,]\d+/.test(t);
    const m = t.match(/(?:^|\s)[-−–]\d+/) || t.match(/\d+/);
    const qty = m ? parseInt(m[0].trim().replace(/[−–]/, '-'), 10) : null;
    let delivery = null;
    if (/доставк/.test(t)) delivery = true;
    else if (/самовывоз/.test(t)) delivery = false;
    return { t, product, qty, dec, delivery };
  }

  function handle(text) {
    const raw = String(text || '').trim();
    if (!raw) return;
    add(raw, 'user');
    botReply(raw);
  }

  function botReply(raw) {
    const p = parse(raw), t = p.t;

    if (/начать заново|^заново$|^сброс$|^сначала$/.test(t)) { reset(); return; }

    if (s.pending === 'delivery') {
      if (p.delivery === true) { s.delivery = true; askConfirm(); return; }
      if (p.delivery === false) { s.delivery = false; askConfirm(); return; }
    }
    if (s.pending === 'confirm' && /^(да|ага|подтверждаю|подтвердить|верно|ок|ok|yes)(\s|$|[!.,])/.test(t)) {
      confirmOrder(); return;
    }
    if (s.done) { s.product = null; s.qty = null; s.delivery = null; s.done = false; s.pending = null; hideSum(); }

    if (p.dec) {
      if (p.product) s.product = p.product;
      s.pending = 'qty';
      add('Нужно целое число: от ' + MIN + ' до ' + MAX + ' штук. Сколько?');
      return;
    }
    if (p.product) s.product = p.product;
    if (p.qty !== null) {
      if (p.qty < MIN || p.qty > MAX) {
        s.pending = 'qty';
        add('Можно от ' + MIN + ' до ' + MAX + ' штук за раз. Сколько нужно?');
        return;
      }
      s.qty = p.qty;
    }
    if (!p.product && p.qty === null && p.delivery === null) {
      if (s.pending === 'confirm') {
        add('Напишите «Подтвердить» или «Начать заново», либо укажите новый заказ.');
      } else if (!s.product && s.qty === null) {
        add('Не понял запрос. Что печатаем и сколько? Например: «200 визиток» или «50 листовок».');
      } else if (!s.product) {
        add('Что печатаем: визитки или листовки?');
      } else {
        add('Сколько штук? От ' + MIN + ' до ' + MAX + '.');
      }
      return;
    }
    if (!s.product) { s.pending = 'product'; add('Что печатаем: визитки или листовки?'); return; }
    if (s.qty === null) { s.pending = 'qty'; add('Сколько штук? От ' + MIN + ' до ' + MAX + '.'); return; }

    if (p.delivery !== null) { s.delivery = p.delivery; askConfirm(); }
    else askDelivery();
  }

  // autoshow: plays one order when the chat scrolls into view; any human touch cancels it
  const AUTO_TEXT = 'Нужно 200 визиток';
  const auto = { running: false, started: false, typed: false, chip: null, timers: new Set() };
  let gen = 0, touched = false;

  function wait(ms) {
    const my = gen;
    return new Promise((resolve) => {
      const id = setTimeout(() => { auto.timers.delete(id); resolve(my === gen); }, ms);
      auto.timers.add(id);
    });
  }
  function cancelAuto() {
    if (!auto.running) return;
    auto.running = false;
    gen++;
    auto.timers.forEach((id) => clearTimeout(id));
    auto.timers.clear();
    if (auto.chip) { auto.chip.classList.remove('is-pressed'); auto.chip = null; }
    removeTyping();
    if (auto.typed) { auto.typed = false; input.value = ''; }
    log.setAttribute('aria-live', 'polite');
  }
  function onHuman(e) {
    touched = true;
    if (!auto.running) return;
    cancelAuto();
    const t = e.target && e.target.closest ? e.target : null;
    if (t && t.closest('.sh-input')) reset(false);
  }
  ['pointerdown', 'keydown', 'focusin'].forEach((ev) => chat.addEventListener(ev, onHuman, true));

  async function typingWait(ms) {
    typingOn();
    const ok = await wait(ms);
    removeTyping();
    return ok;
  }
  async function runAuto() {
    if (auto.running || auto.started || touched || reduced() || document.hidden) return;
    auto.started = true;
    auto.running = true;
    const my = ++gen;
    log.setAttribute('aria-live', 'off');
    if (!(await wait(500)) || my !== gen) return;
    auto.typed = true;
    for (let i = 0; i < AUTO_TEXT.length; i++) {
      if (!(await wait(45 + (i % 5) * 5)) || my !== gen) return;
      input.value += AUTO_TEXT[i];
    }
    if (!(await wait(300)) || my !== gen) return;
    auto.typed = false;
    input.value = '';
    add(AUTO_TEXT, 'user');
    if (!(await typingWait(700)) || my !== gen) return;
    botReply(AUTO_TEXT);
    if (my !== gen) return;
    if (!(await wait(1300)) || my !== gen) return;
    const chip = Array.prototype.find.call(quick.querySelectorAll('.sh-chip'), (b) => b.getAttribute('data-sh-send') === 'Доставка');
    if (chip) {
      const val = chip.getAttribute('data-sh-send') || 'Доставка';
      auto.chip = chip;
      chip.classList.add('is-pressed');
      if (!(await wait(250)) || my !== gen) return;
      chip.classList.remove('is-pressed');
      auto.chip = null;
      add(val, 'user');
      if (!(await typingWait(700)) || my !== gen) return;
      botReply(val);
      if (my !== gen) return;
    }
    auto.running = false;
    log.setAttribute('aria-live', 'polite');
  }

  function enoughVisible() {
    const r = chat.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    if (vh <= 0 || r.height <= 0) return false;
    const vis = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    return vis >= Math.min(r.height, vh) * 0.45 - 0.5;
  }
  if ('IntersectionObserver' in window) {
    const th = [];
    for (let i = 0; i <= 20; i++) th.push(i / 20);
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((en) => en.isIntersecting)) return;
      if (!enoughVisible()) return;
      if (auto.started || auto.running || touched || reduced() || document.hidden) return;
      io.disconnect();
      runAuto();
    }, { threshold: th });
    io.observe(chat);
  }

  root.addEventListener('click', (e) => {
    const el = e.target && e.target.closest ? e.target.closest('[data-sh-send],[data-sh-reset]') : null;
    if (!el) return;
    if (el.hasAttribute('data-sh-reset')) { reset(); return; }
    handle(el.getAttribute('data-sh-send'));
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value.trim();
    if (!v) { input.focus(); return; }
    input.value = '';
    handle(v);
  });
})();
