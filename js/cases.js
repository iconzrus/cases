/* Диалог «Посмотреть экраны»: 4 полных экрана подряд, картинки грузятся только при открытии */
(function () {
  var CAPS = {
    'ozon-pribyl': [
      'Прибыль магазина на Ozon по неделям',
      'Товары за период: 12 артикулов',
      'Комплект постельного белья евро',
      'Журнал загрузки операций'
    ],
    'pisma-v-sdelki': [
      'Входящие за 26.12.2026 разобраны',
      'Письмо стало сделкой № 1050',
      'Сделки клиента',
      'Сбой, очередь и повторная отправка'
    ],
    'dostup-v-kanal': [
      'Кто в канале и до какого числа',
      'Переписка с ботом: Анна Крылова',
      'Переписка с ботом: Анна Мельникова',
      'Все оплаты и уведомления об оплате'
    ],
    'razbor-zayavok-ii': [
      'Очередь заявок на ремонт',
      'Заявка Z-2026-001: разобрана',
      'Заявка Z-2026-002: проверить человеку',
      'Проверка разбора на 30 заявках'
    ],
    'dogovor-schet-akt': [
      'Договоры, счета и акты по сделкам',
      'ООО «Вектор-Климат»: счёт на оплату',
      'ООО «Вектор-Климат»: договор и акт',
      'Папки клиентов: ООО «Вектор-Климат»'
    ],
    'otchet-utrom': [
      'Выручка пекарен за 19.12.2026',
      'Переписка с директором за 19.12.2026',
      'Выручка пекарен за 10.12.2026',
      'Архив отчётов за декабрь 2026'
    ],
    'sklad-skaner': [
      'Остатки, нехватка и расхождения на 27.12.2026',
      'Склад по штрихкодам: приёмка, отгрузка, перемещение',
      'Фильтр масляный АвтоЛайн АЛ-1001',
      'Пересчёт ПС-0001'
    ],
    'avito-v-tablicu': [
      'Заказы с Авито в одной таблице',
      'Столбцы таблицы и выгрузки',
      'Сообщения менеджеру и их заказы',
      'Журнал синхронизации'
    ]
  };

  var dlg = document.getElementById('auto-dlg');
  if (!dlg) return;
  var body = dlg.querySelector('.auto-dlg-body');
  var closeBtn = dlg.querySelector('.auto-dlg-close');
  var lastTrigger = null;
  var currentKey = null;

  function render(key) {
    if (currentKey === key) return;
    currentKey = key;
    body.innerHTML = '';
    var caps = CAPS[key] || [];
    for (var i = 0; i < 4; i++) {
      var fig = document.createElement('figure');
      fig.className = 'auto-dlg-fig';
      var sc = document.createElement('div');
      sc.className = 'auto-dlg-scroll';
      var img = document.createElement('img');
      img.src = 'media/auto/' + key + '-' + (i + 1) + '.webp';
      img.width = 1920;
      img.height = 1200;
      img.alt = caps[i] || '';
      img.decoding = 'async';
      sc.appendChild(img);
      var cap = document.createElement('figcaption');
      cap.textContent = caps[i] || '';
      fig.appendChild(sc);
      fig.appendChild(cap);
      body.appendChild(fig);
    }
    body.scrollTop = 0;
  }

  function close() {
    if (dlg.open) dlg.close();
  }

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('a.auto-open') : null;
    if (!t) return;
    var key = t.getAttribute('data-key');
    if (!key || !CAPS[key]) return;
    if (typeof dlg.showModal !== 'function') return;
    e.preventDefault();
    lastTrigger = t;
    render(key);
    dlg.showModal();
  });

  closeBtn.addEventListener('click', close);
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg) close();
  });
  dlg.addEventListener('close', function () {
    body.innerHTML = '';
    currentKey = null;
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
    lastTrigger = null;
  });
})();
