/* Диалог «Посмотреть экраны»: 4 полных экрана подряд, картинки грузятся только при открытии */
(function () {
  var CAPS = {
    'case-ceny': ['Зелёным отмечена самая низкая цена. Внизу видно, где цена изменилась за сутки.'],
    'case-amocrm': ['Слева три заявки с сайта, справа уведомления о создании и обновлении сделок.'],
    'case-sverka': ['Четыре неоплаченных счёта и два платежа без счёта вынесены в сводку.'],
    'orbita': [
      'Демо на вымышленных данных. Из шести покупателей трое ждут монтаж за пять дней. 1,35 млн ₽ — сумма двух открытых сделок.',
      'Покупатель ждёт готовый склад. В его карточке можно сравнить обещание из рекламы с регламентом.',
      'Директор оставляет одну сделку себе и подтверждает две задачи. До согласования в реестре ничего не меняется.',
      'В 14:00 директор проверяет исполнение. Анна ждёт инженера, Илья подготовил правку. Публикация ещё впереди.'
    ],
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
    'orbita': 'media/auto/orbita.mp4?v=2',
    'ozon-pribyl': 'media/auto/ozon-pribyl.mp4',
    'dostup-v-kanal': 'media/auto/dostup-v-kanal.mp4',
    'razbor-zayavok-ii': 'media/auto/razbor-zayavok-ii.mp4'
  };

  var dlg = document.getElementById('auto-dlg');
  if (!dlg) return;
  var body = dlg.querySelector('.auto-dlg-body');
  var closeBtn = dlg.querySelector('.auto-dlg-close:not(#gallery-zoom)');
  var lastTrigger = null;
  var currentKey = null;

  function render(key) {
    if (currentKey === key && dlg.open) return;
    currentKey = key;
    var source = lastTrigger && lastTrigger.closest('.wk2-card');
    var title = source && source.querySelector('h3');
    document.getElementById('gallery-title').textContent = title ? title.textContent : 'Экраны проекта';
    body.classList.remove('expanded');
    zoom.hidden = key === 'orbita';
    zoom.setAttribute('aria-pressed', 'false');
    zoom.textContent = 'Увеличить';
    body.innerHTML = '';
    if (key === 'orbita') {
      var demoBar = document.createElement('div');
      demoBar.className = 'auto-dlg-demo';
      demoBar.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 18px;margin:0 0 clamp(16px,1.8vw,24px);padding:12px 16px;border-radius:4px;background:#c4f558;color:#103b31';
      var demoBarText = document.createElement('p');
      demoBarText.textContent = 'Орбита · Демо на тестовых данных';
      demoBarText.style.cssText = 'margin:0;font-weight:700;font-size:clamp(16px,1.2vw,20px);line-height:1.25';
      var demoBarLink = document.createElement('a');
      demoBarLink.className = 'try-desk';
      demoBarLink.href = 'orbita/';
      demoBarLink.textContent = 'Открыть демо ↗';
      demoBarLink.style.cssText = 'display:inline-flex;align-items:center;min-height:46px;padding:0 20px;border-radius:2px;background:#103b31;color:#f6f7f2;font-weight:700;font-size:clamp(16px,1.1vw,19px);line-height:1.2;text-decoration:none;white-space:nowrap';
      demoBar.appendChild(demoBarText);
      demoBar.appendChild(demoBarLink);
      body.appendChild(demoBar);
    }
    if (VIDEOS[key]) {
      var vfig = document.createElement('figure');
      vfig.className = 'auto-dlg-fig auto-dlg-video';
      var video = document.createElement('video');
      video.controls = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('preload', 'none');
      video.setAttribute('poster', 'media/auto/' + key + '-poster.webp');
      var orbita = key === 'orbita';
      if (orbita) {
        var cc = document.createElement('track');
        cc.kind = 'captions';
        cc.label = 'Русский';
        cc.srclang = 'ru';
        cc.src = 'media/auto/orbita.vtt?v=2';
        video.appendChild(cc);
        video.setAttribute('aria-label', 'Орбита. Как директор проверяет обещания клиентам');
      }
      video.width = orbita ? 1280 : 1440;
      video.height = orbita ? 720 : 1080;
      video.src = VIDEOS[key];
      var vcap = document.createElement('figcaption');
      vcap.textContent = orbita ? 'Орбита · 1 мин 15 с · Включите звук или русские субтитры' : 'Ролик на минуту: как это работает';
      vfig.appendChild(video);
      vfig.appendChild(vcap);
      body.appendChild(vfig);
    }
    if (key === 'orbita') {
      var intro = document.createElement('div');
      intro.style.cssText = 'padding:0 0 18px;max-width:68ch;line-height:1.45';
      var heading = document.createElement('h2');
      heading.textContent = 'Орбита · ИИ для директора';
      heading.style.cssText = 'margin:0 0 8px;font-size:clamp(21px,3vw,32px);line-height:1.15';
      intro.appendChild(heading);
      intro.appendChild(document.createTextNode('Реклама обещает монтаж за пять дней. Продажи могут подтвердить только отгрузку. Директор поручает двум отделам разобраться и проверяет результат. Четыре экрана работающего стенда на вымышленных данных.'));
      body.appendChild(intro);
    }
    var caps = CAPS[key] || [];
    for (var i = 0; i < caps.length; i++) {
      var fig = document.createElement('figure');
      fig.className = 'auto-dlg-fig';
      var sc = document.createElement('div');
      sc.className = 'auto-dlg-scroll';
      var img = document.createElement('img');
      var png = key === 'orbita';
      img.src = key.startsWith('case-') ? 'media/' + key + '.webp' : 'media/auto/' + key + '-' + (i + 1) + (png ? '.png' : '.webp');
      img.width = png ? 1440 : 1920;
      img.height = png ? 900 : 1200;
      img.alt = caps[i] || '';
      img.decoding = 'async';
      if (png) {
        var picture = document.createElement('picture');
        var phone = document.createElement('source');
        phone.media = '(max-width: 700px)';
        phone.srcset = 'media/auto/orbita-phone-' + (i + 1) + '.png';
        picture.appendChild(phone);
        img.style.cssText = 'width:100%;max-width:100%;min-width:0;height:auto';
        picture.appendChild(img);
        sc.appendChild(picture);
      } else sc.appendChild(img);
      var cap = document.createElement('figcaption');
      cap.textContent = caps[i] || '';
      fig.appendChild(sc);
      fig.appendChild(cap);
      body.appendChild(fig);
    }
    if (key === 'orbita') {
      var link = document.createElement('a');
      link.textContent = 'Обсудить проект в Telegram';
      link.href = 'https://t.me/iconzrus';
      link.target = '_blank';
      link.rel = 'noopener';
      link.style.cssText = 'display:block;text-align:center;color:inherit;text-decoration:underline;padding:20px 10px';
      body.appendChild(link);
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

  var zoom = document.getElementById('gallery-zoom');
  zoom.addEventListener('click', function () {
    var panels = Array.from(body.querySelectorAll('.auto-dlg-scroll'));
    var current = panels.find(el => el.getBoundingClientRect().bottom > body.getBoundingClientRect().top);
    var top = current && current.getBoundingClientRect().top;
    var large = body.classList.toggle('expanded');
    zoom.setAttribute('aria-pressed', String(large));
    zoom.textContent = large ? 'Целиком' : 'Увеличить';
    if (current) body.scrollTop += current.getBoundingClientRect().top - top;
  });

  function openOrbitaFromHash() {
    if (location.hash !== '#orbita') return;
    var t = document.querySelector('a.auto-open[data-key="orbita"]');
    if (!t || dlg.open || typeof dlg.showModal !== 'function') return;
    lastTrigger = t;
    render('orbita');
    dlg.showModal();
  }
  window.addEventListener('hashchange', openOrbitaFromHash);
  openOrbitaFromHash();

  closeBtn.addEventListener('click', close);
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg) close();
  });
  dlg.addEventListener('close', function () {
    if (dlg.open) return;
    var v = body.querySelector('video');
    if (v) v.pause();
    body.innerHTML = '';
    currentKey = null;
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
    lastTrigger = null;
    if (location.hash === '#orbita') {
      try { history.replaceState(null, '', location.pathname + location.search); }
      catch (e) { location.replace(location.pathname + location.search); }
    }
  });
})();
