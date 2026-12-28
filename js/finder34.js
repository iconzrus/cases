/* works.html: библиотека портфолио — вкладки, поиск, счётчик, якоря */
(function () {
  'use strict';
  var doc = document;
  var q = doc.getElementById('wk3-q');
  var clearBtn = doc.getElementById('wk3-clear');
  var resetBtn = doc.getElementById('wk3-reset');
  var emptyBox = doc.getElementById('wk3-empty');
  var countEl = doc.getElementById('wk3-count');
  var statusEl = doc.getElementById('wk3-status');
  var featured = doc.getElementById('wk3-featured');
  var tabs = Array.prototype.slice.call(doc.querySelectorAll('.wk3-tab'));
  if (!q || !tabs.length) return;

  var items = Array.prototype.slice.call(doc.querySelectorAll(
    '.wk2-card, #wk2-video, .wk2-reels:not(.wk3-films), #final-reels figure, #wk2-mini .wk2-case'
  )).filter(function (el) {
    return !el.closest('#dlg, #auto-dlg');
  });

  var SYN = {
    'сайт': ['лендинг', 'веб', 'страниц'],
    'лендинг': ['сайт'],
    '1с': ['1c', 'commerceml', 'обмен'],
    'crm': ['битрикс', 'амо', 'amocrm', 'сделк'],
    'битрикс': ['crm', 'сделк'],
    'амо': ['crm', 'amocrm'],
    'бот': ['телеграм', 'telegram', 'чат', 'сценар'],
    'телеграм': ['бот', 'tg'],
    'ии': ['ai', 'нейросет', 'gpt', 'агент'],
    'ai': ['ии', 'нейросет'],
    'маркетплейс': ['ozon', 'wildberries', 'wb', 'авито', 'яндекс'],
    'озон': ['ozon', 'маркетплейс'],
    'склад': ['остатк', 'накладн', 'штрихкод', 'мойсклад'],
    'счет': ['платеж', 'оплат', 'сверк', 'счёт'],
    'счёт': ['счет', 'платеж', 'оплат'],
    'документ': ['pdf', 'акт', 'договор', 'накладн', 'счет'],
    'видео': ['рилс', 'ролик', 'монтаж', 'шортс', 'интро'],
    'рилс': ['видео', 'ролик', 'shorts'],
    'excel': ['таблиц', 'xls', 'csv'],
    'таблица': ['excel', 'таблиц', 'google'],
    'автоматизация': ['бот', 'скрипт', 'обмен', 'интеграц'],
    'калькулятор': ['расчет', 'расчёт', 'смет'],
    'смета': ['калькулятор', 'расчет'],
    'заявк': ['письм', 'форм', 'лид'],
    'клиент': ['заказ', 'заявк', 'покупател'],
    'товар': ['остатк', 'товар', 'прайс', 'заказ'],
    'демо': ['стенд', 'попробоват']
  };

  function norm(s) {
    return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[«»“”"„]/g, '').replace(/\s+/g, ' ').trim();
  }

  function catOf(el) {
    if (el.closest('.wk2-mini-sec')) return 'mini';
    if (el.matches('.wk2-reels, #wk2-video, #final-reels figure')) return 'video';
    if (el.closest('.wk2-auto') || el.closest('.wk3-featured')) return 'auto';
    if (el.closest('.wk2-sites')) return 'sites';
    return 'auto';
  }

  function isDemo(el) {
    if (el.closest('[data-demo]')) return true;
    if (el.querySelector('.try-desk')) return true;
    if (!el.querySelector('.wk2-demo')) return false;
    return !!el.querySelector('a[href$="index.html"], a[href$="/"]');
  }

  var data = items.map(function (el) {
    var terms = el.getAttribute('data-terms') || '';
    return {
      el: el,
      cat: catOf(el),
      demo: isDemo(el),
      hay: norm(el.textContent + ' ' + terms)
    };
  });

  var total = data.length;
  var state = { tab: 'all', query: '' };

  function matchesQuery(rec, tokens) {
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (!t) continue;
      var found = rec.hay.indexOf(t) !== -1;
      if (!found && SYN[t]) {
        var alts = SYN[t];
        for (var j = 0; j < alts.length; j++) {
          if (rec.hay.indexOf(norm(alts[j])) !== -1) { found = true; break; }
        }
      }
      if (!found) return false;
    }
    return true;
  }

  function apply() {
    var tokens = norm(state.query).split(' ').filter(Boolean);
    var shown = 0;
    data.forEach(function (rec) {
      var okTab = state.tab === 'all' ||
        (state.tab === 'new' ? rec.el.hasAttribute('data-new') : state.tab === 'demo' ? rec.demo : rec.cat === state.tab);
      var ok = okTab && matchesQuery(rec, tokens);
      rec.el.hidden = !ok;
      if (ok) shown++;
    });

    // группы автоматизации
    Array.prototype.forEach.call(doc.querySelectorAll('.wk2-auto h3.wk2-group'), function (h) {
      var grid = h.nextElementSibling;
      var any = false;
      if (grid && grid.classList.contains('wk2-grid')) {
        any = Array.prototype.some.call(grid.querySelectorAll('.wk2-card'), function (c) { return !c.hidden; });
        grid.hidden = !any;
      }
      h.hidden = !any;
    });
    // секции
    function toggleSection(sel) {
      Array.prototype.forEach.call(doc.querySelectorAll(sel), function (sec) {
        var anyCard = Array.prototype.some.call(sec.querySelectorAll('.wk2-card'), function (c) { return !c.hidden; });
        var anyOther = Array.prototype.some.call(sec.querySelectorAll('.wk2-case'), function (c) { return !c.hidden; });
        sec.hidden = !(anyCard || anyOther);
      });
    }
    toggleSection('.wk2-auto');
    toggleSection('.wk2-sites:not(.wk2-auto)');
    toggleSection('#wk3-featured');
    var mini = doc.getElementById('wk2-mini');
    if (mini) {
      var miniHidden = Array.prototype.every.call(mini.querySelectorAll('.wk2-case'), function (c) { return c.hidden; });
      mini.hidden = miniHidden;
    }

    doc.getElementById('movies').hidden = !data.some(rec => rec.cat === 'video' && !rec.el.hidden);
    var films = doc.querySelector('.wk3-films');
    if (films) films.hidden = !films.querySelector('figure:not([hidden])');
    if (countEl) countEl.textContent = String(shown);
    var filtered = state.tab !== 'all' || tokens.length > 0;
    doc.body.classList.toggle('wk3-filtered', filtered);
    if (statusEl) {
      statusEl.textContent = filtered ? ('Показано ' + shown + ' из ' + total + ' работ') : '';
    }
    if (emptyBox) emptyBox.hidden = shown !== 0;
  }

  function setTab(tab, keepAnchor) {
    state.tab = tab;
    if (location.protocol.startsWith('http')) {
      var url = new URL(location.href);
      if (tab === 'all') url.searchParams.delete('view');
      else url.searchParams.set('view', tab);
      if (!keepAnchor) url.hash = '';
      history.replaceState(history.state, '', url);
    }
    tabs.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-tab') === tab ? 'true' : 'false');
    });
  }

  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      setTab(b.getAttribute('data-tab'));
      apply();
    });
  });
  q.addEventListener('input', function () {
    state.query = q.value;
    if (clearBtn) clearBtn.hidden = q.value.length === 0;
    apply();
  });
  q.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && q.value) {
      q.value = '';
      state.query = '';
      if (clearBtn) clearBtn.hidden = true;
      apply();
    }
  });
  if (clearBtn) clearBtn.addEventListener('click', function () {
    q.value = '';
    state.query = '';
    clearBtn.hidden = true;
    apply();
    q.focus();
  });
  if (resetBtn) resetBtn.addEventListener('click', function () {
    q.value = '';
    state.query = '';
    if (clearBtn) clearBtn.hidden = true;
    setTab('all');
    apply();
    q.focus();
  });

  // стрелки между вкладками
  tabs.forEach(function (b, i) {
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var n = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[n].focus();
    });
  });

  // якоря: прямой вход и hashchange независимо от фильтров
  function revealHash() {
    var id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { id = location.hash.slice(1); }
    if (!id) return;
    var target = doc.getElementById(id);
    if (!target) return;
    if (target.closest('[hidden]')) {
      q.value = '';
      state.query = '';
      if (clearBtn) clearBtn.hidden = true;
      setTab('all', true);
      apply();
      if (typeof target.scrollIntoView === 'function') {
        requestAnimationFrame(function () { target.scrollIntoView({ block: 'start' }); });
      }
    }
  }
  window.addEventListener('hashchange', revealHash);

  var initial = new URLSearchParams(location.search).get('view');
  if (!location.hash && tabs.some(function (t) { return t.dataset.tab === initial; })) setTab(initial);
  apply();
  revealHash();
})();
