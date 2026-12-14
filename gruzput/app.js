// ГрузПуть v2 · калькулятор, часы, появление секций
(function () {
  'use strict';

  var NBSP = '\u00A0';

  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  }

  // Статус-строка: время МСК + дата в путевом листе
  function tick() {
    var clock = document.getElementById('clock');
    if (clock) {
      clock.textContent = new Intl.DateTimeFormat('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Moscow'
      }).format(new Date());
    }
  }
  tick();
  setInterval(tick, 15000);

  var wbDate = document.getElementById('wb-date');
  if (wbDate) {
    var now = new Date();
    var p = function (x) { return (x < 10 ? '0' : '') + x; };
    wbDate.textContent = p(now.getDate()) + '.' + p(now.getMonth() + 1) + '.' + now.getFullYear();
  }

  // Калькулятор-путевой лист
  var calc = document.getElementById('calc');
  var totalEl = document.getElementById('total');
  var hoursEl = document.getElementById('hours');
  var moversEl = document.getElementById('movers');

  var state = { hours: 2, movers: 0 };

  function hourWord(n) {
    var d10 = n % 10, d100 = n % 100;
    if (d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14)) { return 'часа'; }
    return 'часов';
  }

  function moversText(n) {
    if (n === 0) { return 'без грузчиков'; }
    var d10 = n % 10, d100 = n % 100;
    var word = (d10 === 1 && d100 !== 11) ? 'грузчик'
      : (d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14)) ? 'грузчика' : 'грузчиков';
    return n + NBSP + word;
  }

  function render() {
    hoursEl.textContent = state.hours;
    moversEl.textContent = state.movers;
    var car = document.querySelector('input[name="car"]:checked');
    var rate = Number(car.value);
    var sum = rate * state.hours + 600 * state.movers * state.hours;
    totalEl.innerHTML = 'от ' + fmt(sum) + NBSP + '₽';
    var summary = document.getElementById('calc-summary');
    if (summary) {
      summary.textContent = car.dataset.car + ', ' + state.hours + ' ' +
        hourWord(state.hours) + ', ' + moversText(state.movers);
    }
  }

  if (calc) {
    calc.addEventListener('change', function (e) {
      if (e.target.name === 'car') { render(); }
    });

    calc.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-step]');
      if (!btn) { return; }
      var d = Number(btn.dataset.d);
      if (btn.dataset.step === 'hours') {
        state.hours = Math.min(24, Math.max(2, state.hours + d));
      } else {
        state.movers = Math.min(4, Math.max(0, state.movers + d));
      }
      render();
    });

    calc.addEventListener('submit', function (e) {
      e.preventDefault();
      var car = document.querySelector('input[name="car"]:checked');
      var summary = [car.dataset.car, 'Часы: ' + state.hours,
        'Грузчики: ' + state.movers, 'Стоимость: ' + totalEl.textContent].join('. ');
      document.getElementById('estimate').value = summary;
      var quote = document.getElementById('quote-summary');
      quote.textContent = summary;
      quote.hidden = false;
      document.getElementById('request').scrollIntoView({ behavior: 'smooth' });
    });

    render();
  }

  // Форма заявки: демо-режим
  var order = document.getElementById('order');
  if (order) {
    order.addEventListener('submit', function (e) {
      if (!order.checkValidity()) {
        e.preventDefault();
        order.reportValidity();
        return;
      }
      e.preventDefault();
      var note = document.getElementById('form-note');
      if (note) { note.hidden = false; }
    });
  }

  // Появление секций: fade + translateY(16px), stagger 60ms
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));

  items.forEach(function (el) {
    var sibs = el.parentElement.querySelectorAll('.reveal');
    var i = Array.prototype.indexOf.call(sibs, el);
    el.style.transitionDelay = (i > 0 ? i * 60 : 0) + 'ms';
  });

  if (reduced || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    items.forEach(function (el) { io.observe(el); });
  }
})();
