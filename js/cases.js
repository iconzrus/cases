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
    ],
    'ostatki-obmen': [
      'Остаток со склада сам уходит в десять кабинетов',
      'Последняя кружка: что произошло после продажи',
      'Кабинет не ответил, остаток ждёт и уходит позже',
      'Заказы из всех кабинетов в одном списке'
    ],
    'zapis-k-masteru': [
      'День салона: 18 записей, 9 пришли ночью',
      'Переписка с ботом: запись, напоминание, занятое время',
      'Какие напоминания ушли, а какие ждут',
      'Карточка клиента с переносами и визитами'
    ],
    'zayavka-ne-teryaetsya': [
      'Кто ждёт ответа и сколько минут осталось',
      'Путь одной заявки: напоминание, передача, ответ',
      'Битрикс24 отказал по лимиту, запросы ушли через минуту',
      'Декабрь по менеджерам: кто отвечает вовремя'
    ],
    'otzyvy-marketplejsov': [
      'Жалоба с пятью звёздами и черновик ответа',
      'На что жалуются: брак, размер, качество, доставка',
      'Что не ушло и почему',
      'Кто проверил ответ и что в нём поправил'
    ],
    'prajsy-v-katalog': [
      'Цены пяти поставщиков рядом, лучшая выделена',
      'Что подорожало, подешевело и пропало',
      'Цена выросла в 10 раз и ждёт проверки',
      'Похожие названия объединяет человек'
    ],
    'sverka-oplat': [
      'Девять расхождений на 53 600 ₽, крупные сверху',
      'Один заказ: оплата, комиссия, возврат, итог',
      'Сколько ждали и сколько пришло в банк по дням',
      'Связь оборвалась, загрузка продолжилась с того же места'
    ],
    'sajt-i-1s': [
      'Заказ на сайте и документ сошлись по семи полям',
      'Витрина с ценами и остатками после обмена',
      'Файл пришёл оборванным, старые остатки на месте',
      'Журнал: 25 заказов передано, повторов нет'
    ],
    'dolgi-napominaniya': [
      'Кто сколько должен и когда ему писали',
      'Письмо клиенту с точным остатком долга',
      'Когда письмо не уходит и когда нужен звонок',
      'Долги по срокам: от недели до месяца и больше'
    ],
    'kofe-k-vremeni': [
      'Телефон гостя: меню, время, номер заказа',
      'Экран бариста: что готовить сейчас',
      'Двое выбрали последнее место, второму предложили 10:20',
      'Загрузка утра и самые частые напитки'
    ],
    'baza-znanij': [
      'Ответ, цитата и сам пункт документа',
      'Ответа в документах нет, вопрос ушёл человеку',
      'Проверка на 30 вопросах: 20 верно, 10 человеку',
      'ИИ недоступен, поиск по документам работает'
    ],
    'magazin-kraski': [
      'Каталог: оттенки, цены и остатки',
      'Цвет в комнате и расчёт на 36 м²',
      'Счёт для компании на 47 780 ₽',
      'Последняя банка: второму предложен похожий цвет'
    ],
    'kviz-smeta': [
      'Шаг «Наполнение»: чертёж шкафа и итог 103 320 ₽',
      'Смета № КВ-1028: размеры, состав и цена',
      'Заявка КВ-1028 в списке мастерской',
      'Ширина 320 см не проходит: подсказка, что исправить'
    ],
    'podderzhka-dialog': [
      'Переданный чат в консоли: причина и история',
      'Ответ из базы знаний со ссылкой на статью',
      'Вопрос вне базы передан в очередь оператору',
      'Оператор ответил, бот в разговор не вмешался'
    ],
    'kabinet-zakaza': [
      'Заказ с изделиями, суммой и трекером доставки',
      'Документы заказа: счёт на оплату в PDF',
      'Переписка с магазином по заказу',
      'Повтор заказа: новые цены и отсутствующий товар'
    ],
    'ceny-postavshchika': [
      'Сводка закупочных цен по материалам',
      'История цены одного артикула',
      'Изменилась разметка, последняя подтверждённая цена сохранена',
      'После исправления проверка снова получает цену'
    ],
    'bot-kursa': [
      'Бот подтверждает оплату курса',
      'Первый урок со схемой света и заданием',
      'До второго урока осталась минута',
      'Второй урок открыт, прогресс сохранён'
    ]
  };

  var VIDEOS = {
    'ozon-pribyl': 'media/auto/ozon-pribyl.mp4',
    'dostup-v-kanal': 'media/auto/dostup-v-kanal.mp4',
    'razbor-zayavok-ii': 'media/auto/razbor-zayavok-ii.mp4'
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
    if (VIDEOS[key]) {
      var vfig = document.createElement('figure');
      vfig.className = 'auto-dlg-fig auto-dlg-video';
      var video = document.createElement('video');
      video.controls = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('preload', 'none');
      video.setAttribute('poster', 'media/auto/' + key + '-poster.webp');
      video.width = 1440;
      video.height = 1080;
      video.src = VIDEOS[key];
      var vcap = document.createElement('figcaption');
      vcap.textContent = 'Ролик на минуту: как это работает';
      vfig.appendChild(video);
      vfig.appendChild(vcap);
      body.appendChild(vfig);
    }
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
    var v = body.querySelector('video');
    if (v) v.pause();
    body.innerHTML = '';
    currentKey = null;
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
    lastTrigger = null;
  });
})();
