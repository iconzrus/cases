(() => {
  'use strict';
  const root = document.getElementById('shift');
  if (!root) return;
  const log = root.querySelector('.sh-log');
  const quick = root.querySelector('.sh-quick');
  const form = root.querySelector('.sh-form');
  const input = root.querySelector('.sh-input');
  if (!log || !quick || !form || !input) return;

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

  function add(text, who) {
    const d = document.createElement('div');
    d.className = 'sh-msg sh-msg--' + (who === 'user' ? 'user' : 'bot');
    d.textContent = text;
    log.appendChild(d);
    scrollLog();
    return d;
  }
  function setQuick(list) {
    quick.textContent = '';
    (list || []).forEach((q) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sh-chip';
      b.textContent = q.label;
      b.setAttribute('data-sh-send', q.value);
      quick.appendChild(b);
    });
  }

  function askDelivery() {
    s.delivery = null;
    s.pending = 'delivery';
    add(item(s.product, s.qty) + ' × ' + RATES[s.product] + ' ₽ = ' + money(base()) + '. Как получите: самовывоз или доставка (+' + DELIVERY + ' ₽)?');
    setQuick([
      { label: 'Самовывоз', value: 'Самовывоз' },
      { label: 'Доставка +' + DELIVERY + ' ₽', value: 'Доставка' }
    ]);
  }
  function askConfirm() {
    s.pending = 'confirm';
    const how = s.delivery ? 'Доставка +' + DELIVERY + ' ₽. ' : 'Самовывоз. ';
    add(how + 'Итого: ' + money(total()) + ' (' + item(s.product, s.qty) + '). Подтверждаете заказ?');
    setQuick([
      { label: 'Подтвердить', value: 'Подтвердить' },
      { label: 'Начать заново', value: 'Начать заново' }
    ]);
  }
  function confirmOrder() {
    const n = 1000 + Math.floor(Math.random() * 9000);
    s.done = true;
    s.pending = null;
    add('Готово. Демо-заказ № ' + n + ': ' + item(s.product, s.qty) + ', ' +
      (s.delivery ? 'доставка' : 'самовывоз') + ', итог ' + money(total()) + '. Это демо: заявка никуда не отправляется.');
    setQuick([{ label: 'Начать заново', value: 'Начать заново' }]);
  }
  function reset() {
    log.textContent = '';
    s.product = null; s.qty = null; s.delivery = null; s.done = false; s.pending = null;
    add(GREETING);
    setQuick(START_CHIPS);
    input.value = '';
    if (document.activeElement !== input) {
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
    const p = parse(raw), t = p.t;

    if (/начать заново|^заново$|^сброс$|^сначала$/.test(t)) { reset(); return; }

    if (s.pending === 'delivery') {
      if (p.delivery === true) { s.delivery = true; askConfirm(); return; }
      if (p.delivery === false) { s.delivery = false; askConfirm(); return; }
    }
    if (s.pending === 'confirm' && /^(да|ага|подтверждаю|подтвердить|верно|ок|ok|yes)(\s|$|[!.,])/.test(t)) {
      confirmOrder(); return;
    }
    if (s.done) { s.product = null; s.qty = null; s.delivery = null; s.done = false; s.pending = null; }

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
