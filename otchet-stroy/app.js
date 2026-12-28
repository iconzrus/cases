/* Ход работ — состояние в памяти, журнал недели, имитация бота, форма отчёта, PDF. */
(function () {
  'use strict';

  var MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  var MON_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  var PHOTO_LABELS = ['Черновые стены', 'Каркас потолка', 'Выравнивание стен', 'Настил паркета'];
  var MAX_TEXT = 220;
  var MAX_FILE = 6 * 1024 * 1024;

  var WEEKS = [
    { start: '2026-12-07', end: '2026-12-13', label: '7–13 декабря 2026', monthGen: 'декабря' },
    { start: '2026-12-14', end: '2026-12-20', label: '14–20 декабря 2026', monthGen: 'декабря' },
    { start: '2026-12-21', end: '2026-12-27', label: '21–27 декабря 2026', monthGen: 'декабря' }
  ];
  var ACTIVE_WEEK = 1;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function parseDate(iso) {
    var p = iso.split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function isoOf(dt) { return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate()); }
  function daysOfWeek(wk) {
    var out = [], d0 = parseDate(wk.start);
    for (var i = 0; i < 7; i++) {
      var dt = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i);
      out.push({
        date: isoOf(dt), wd: WD[dt.getDay()], num: dt.getDate(),
        mon: MON[dt.getMonth()], monGen: MON_GEN[dt.getMonth()],
        full: dt.getDate() + ' ' + MON_GEN[dt.getMonth()]
      });
    }
    return out;
  }
  function dayLabel(iso) {
    var dt = parseDate(iso);
    return dt.getDate() + ' ' + MON_GEN[dt.getMonth()];
  }
  function nowTime() {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  /* Демо-данные: 4 фото (лист 2×2) и 1 отчёт без фото; дни 15 и 17 — без отчёта. */
  function seedReports() {
    return [
      { id: 'r1', date: '2026-12-14', time: '19:40', photos: [{ kind: 'sprite', idx: 0 }],
        text: 'Демонтаж старой отделки: сняли обои и плитку, вывезли 6 мешков мусора. Стены открыты до основания, пошли трещины по штукатурке.' },
      { id: 'r2', date: '2026-12-16', time: '20:05', photos: [{ kind: 'sprite', idx: 1 }],
        text: 'Собрали каркас потолка по уровню, завели проводку под светильники. Начали зашивку гипсокартоном.' },
      { id: 'r3', date: '2026-12-18', time: '19:55', photos: [{ kind: 'sprite', idx: 2 }],
        text: 'Выровняли стены штукатуркой по маякам, углы и откосы вывели в ноль. Подготовили основание под паркет.' },
      { id: 'r4', date: '2026-12-19', time: '18:20', photos: [{ kind: 'sprite', idx: 3 }],
        text: 'Уложили паркет на подложку, подрезали пристенный зазор. Плинтус поставим в понедельник.' },
      { id: 'r5', date: '2026-12-20', time: '17:10', photos: [],
        text: 'Вывезли остатки материалов и убрали объект. Приняли 18 розеток, замечаний нет.' }
    ];
  }
  function seedChat() {
    var msgs = [{ from: 'bot', text: 'Здравствуйте! Я бот «Ход работ». Присылайте отчёт за день: дату, что сделано и фото. В воскресенье собираю PDF за неделю.' }];
    seedReports().forEach(function (r) {
      msgs.push({ from: 'foreman', report: r });
      msgs.push({ from: 'bot', text: r.photos.length
        ? 'Принято: отчёт за ' + dayLabel(r.date) + ', ' + r.photos.length + ' фото.'
        : 'Принято: отчёт за ' + dayLabel(r.date) + ' без фото. В PDF будет пометка «без фото».' });
    });
    return msgs;
  }

  var state = {
    week: ACTIVE_WEEK, filter: 'all', reports: [], chat: [], seq: 0,
    objects: [], busy: false, pendingFile: null, previewOpen: false
  };

  /* ---------- картинки для листа A4 ---------- */
  var spriteImg = new Image();
  var spriteReady = false;
  if (window.PHOTOS) {
    spriteImg.onload = function () { spriteReady = true; window.OTCHET.ready = true; };
    spriteImg.src = window.PHOTOS;
  }
  var fileImgs = {};
  function ensureFileImage(src) {
    if (fileImgs[src] && fileImgs[src].naturalWidth) return Promise.resolve(fileImgs[src]);
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () { fileImgs[src] = im; resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = src;
    });
  }
  function ensureImages() {
    var jobs = [];
    if (!spriteReady) {
      jobs.push(new Promise(function (resolve) {
        if (spriteReady) { resolve(); return; }
        spriteImg.addEventListener('load', function () { resolve(); });
        spriteImg.addEventListener('error', function () { resolve(); });
      }));
    }
    state.reports.forEach(function (r) {
      r.photos.forEach(function (it) { if (it.kind === 'file') jobs.push(ensureFileImage(it.src)); });
    });
    return Promise.all(jobs);
  }

  /* ---------- DOM-кирпичики ---------- */
  function photoTile(item) {
    var span = document.createElement('span');
    var img = document.createElement('img');
    if (item.kind === 'sprite') {
      span.className = 'ph ph--' + item.idx;
      img.src = window.PHOTOS;
      img.alt = 'Фото: ' + PHOTO_LABELS[item.idx];
      span.title = PHOTO_LABELS[item.idx];
      span.appendChild(img);
      span.appendChild(el('span', 'ph__cap', PHOTO_LABELS[item.idx]));
    } else {
      span.className = 'ph ph--file';
      img.src = item.src;
      img.alt = 'Фото из отчёта прораба';
      span.title = 'Фото из отчёта';
      span.appendChild(img);
    }
    return span;
  }

  function dayCard(d, rep) {
    var li = document.createElement('li');
    var hasRep = !!rep;
    var n = hasRep ? rep.photos.length : 0;
    li.className = 'day ' + (!hasRep ? 'day--empty' : (n ? 'day--photo' : 'day--nophoto'));
    li.dataset.date = d.date;

    var dt = el('div', 'day__date');
    dt.appendChild(el('span', 'day__wd', d.wd));
    dt.appendChild(el('b', 'day__num', String(d.num)));
    dt.appendChild(el('span', 'day__mon', d.mon));
    li.appendChild(dt);

    var body = el('div', 'day__body');
    var top = el('div', 'day__top');
    if (hasRep) {
      top.appendChild(el('span', 'badge ' + (n ? 'badge--ok' : 'badge--warn'), n ? ('Отчёт · ' + n + ' фото') : 'Без фото'));
      top.appendChild(el('span', 'day__time', 'прислан в ' + rep.time));
      body.appendChild(top);
      body.appendChild(el('p', 'day__text', rep.text));
      if (!n) body.appendChild(el('p', 'day__note', 'Фото не приложено — в PDF отчёт попадёт с пометкой «без фото».'));
      li.appendChild(body);
      if (n) {
        var gal = el('div', 'day__gal');
        rep.photos.forEach(function (it) { gal.appendChild(photoTile(it)); });
        li.appendChild(gal);
      }
    } else {
      top.appendChild(el('span', 'badge badge--empty', 'Отчёта нет'));
      body.appendChild(top);
      body.appendChild(el('p', 'day__empty-note', 'Прораб не присылал отчёт за этот день.'));
      li.appendChild(body);
    }
    return li;
  }

  function renderJournal() {
    var wk = WEEKS[state.week];
    var days = daysOfWeek(wk);
    var byDate = {};
    var weekReps = [];
    state.reports.forEach(function (r) {
      if (r.date >= wk.start && r.date <= wk.end) { byDate[r.date] = r; weekReps.push(r); }
    });
    var photos = 0, withPhoto = 0, noPhoto = [];
    weekReps.forEach(function (r) {
      photos += r.photos.length;
      if (r.photos.length) withPhoto++; else noPhoto.push(r.date);
    });
    var repCount = weekReps.length, emptyCount = days.length - repCount;

    $('statReports').textContent = String(repCount);
    $('statPhotos').textContent = String(photos);
    $('statNoPhoto').textContent = String(noPhoto.length);
    $('statEmpty').textContent = String(emptyCount);
    $('cntAll').textContent = String(days.length);
    $('cntPhoto').textContent = String(withPhoto);
    $('cntNoPhoto').textContent = String(noPhoto.length);
    $('cntEmpty').textContent = String(emptyCount);

    var chips = document.querySelectorAll('.filters .chip');
    for (var ci = 0; ci < chips.length; ci++) {
      chips[ci].classList.toggle('is-active', chips[ci].dataset.filter === state.filter);
    }

    /* предупреждение о отчёте без фото */
    var warn = $('warning');
    if (noPhoto.length) {
      warn.hidden = false;
      warn.className = 'warn' + (state.filter === 'nophoto' ? ' warn--focus' : '');
      warn.innerHTML = '';
      var strong = el('strong', '', (noPhoto.length === 1 ? 'Отчёт без фото: ' : 'Отчёты без фото: ') + noPhoto.map(dayLabel).join(', ') + '.');
      var span = el('span', '', state.filter === 'nophoto'
        ? 'Показаны только отчёты без фото. В PDF такой отчёт выходит с оранжевой пометкой «без фото» — добавьте снимок через бота или уточните у прораба.'
        : 'В PDF отчёт выйдет с пометкой «без фото».');
      var left = el('div', 'warn__txt');
      left.appendChild(strong); left.appendChild(document.createTextNode(' ')); left.appendChild(span);
      warn.appendChild(left);
      if (state.filter !== 'nophoto') {
        var btn = el('button', 'warn__act', 'Показать');
        btn.type = 'button'; btn.dataset.act = 'shownophoto';
        warn.appendChild(btn);
      }
    } else if (state.filter === 'nophoto') {
      warn.hidden = false;
      warn.className = 'warn warn--ok warn--focus';
      warn.textContent = 'На этой неделе отчётов без фото нет — у каждого отчёта есть снимок.';
    } else {
      warn.hidden = true; warn.innerHTML = '';
    }

    var list = $('days');
    list.innerHTML = '';
    var shown = 0;
    days.forEach(function (d) {
      var rep = byDate[d.date] || null;
      var ok;
      if (state.filter === 'photo') ok = !!rep && rep.photos.length > 0;
      else if (state.filter === 'nophoto') ok = !!rep && rep.photos.length === 0;
      else if (state.filter === 'empty') ok = !rep;
      else ok = true;
      if (!ok) return;
      shown++;
      list.appendChild(dayCard(d, rep));
    });
    if (!shown) list.appendChild(el('li', 'days__none', 'На этой неделе нет дней под выбранный фильтр.'));
  }

  function chatMsg(m) {
    var div = el('div', 'msg ' + (m.from === 'bot' ? 'msg--bot' : 'msg--foreman'));
    var who = el('div', 'msg__who');
    who.appendChild(el('span', '', m.from === 'bot' ? 'Бот «Ход работ»' : 'Прораб · демо'));
    if (m.time) who.appendChild(el('span', 'msg__time', m.time));
    div.appendChild(who);
    if (m.report) {
      var r = m.report;
      div.appendChild(el('div', 'msg__text', 'Отчёт за ' + dayLabel(r.date) + ': ' + r.text));
      if (r.photos.length) {
        var ph = el('div', 'msg__photos');
        r.photos.forEach(function (it) { ph.appendChild(photoTile(it)); });
        div.appendChild(ph);
      } else {
        div.appendChild(el('span', 'msg__flag', 'без фото'));
      }
    } else {
      div.appendChild(el('div', 'msg__text', m.text));
    }
    return div;
  }

  function renderChat() {
    var log = $('chatLog');
    log.innerHTML = '';
    state.chat.forEach(function (m) { log.appendChild(chatMsg(m)); });
    log.scrollTop = log.scrollHeight;
  }

  function renderWeekNav() {
    $('weekRange').textContent = WEEKS[state.week].label;
    $('prevWeek').disabled = state.week <= 0;
    $('nextWeek').disabled = state.week >= WEEKS.length - 1;
  }

  function renderAll() { renderWeekNav(); renderJournal(); renderChat(); }

  /* ---------- форма бота «Добавить отчёт» ---------- */
  function formMsg(kind, text) {
    var box = $('formMsg');
    if (!text) { box.hidden = true; box.textContent = ''; box.className = 'form__msg'; return; }
    box.hidden = false;
    box.className = 'form__msg form__msg--' + kind;
    box.textContent = text;
  }
  function fillDateSelect() {
    var sel = $('fDate');
    var days = daysOfWeek(WEEKS[state.week]);
    var taken = {};
    state.reports.forEach(function (r) { taken[r.date] = true; });
    var freeDate = null;
    sel.innerHTML = '';
    days.forEach(function (d) {
      var o = document.createElement('option');
      o.value = d.date;
      o.textContent = d.wd + ', ' + d.num + ' ' + d.monGen + (taken[d.date] ? ' — отчёт уже есть' : '');
      sel.appendChild(o);
      if (!freeDate && !taken[d.date]) freeDate = d.date;
    });
    sel.value = freeDate || days[0].date;
  }
  function syncDateHint() {
    var date = $('fDate').value;
    var exists = state.reports.some(function (r) { return r.date === date; });
    if (exists) formMsg('err', 'На ' + dayLabel(date) + ' отчёт уже есть. Дубль не создадим — выберите другой день.');
    else formMsg('', '');
  }
  function resetFormFields() {
    $('fText').value = '';
    $('fCount').textContent = '0';
    $('fPhoto').value = '';
    $('fPhotoInfo').textContent = 'Без фото отчёт попадёт в журнал и PDF с пометкой «без фото».';
    state.pendingFile = null;
    formMsg('', '');
  }
  function openForm() {
    fillDateSelect();
    resetFormFields();
    $('openForm').hidden = true;
    $('reportForm').hidden = false;
    syncDateHint();
    $('fText').focus();
  }
  function closeForm() {
    $('reportForm').hidden = true;
    $('openForm').hidden = false;
    resetFormFields();
  }
  function onFileChange() {
    var input = $('fPhoto');
    var f = input.files && input.files[0];
    state.pendingFile = null;
    if (!f) { $('fPhotoInfo').textContent = 'Без фото отчёт попадёт в журнал и PDF с пометкой «без фото».'; return; }
    if (!/^image\//.test(f.type)) {
      formMsg('err', 'Нужен файл изображения (jpg или png).');
      input.value = ''; state.pendingFile = null;
      $('fPhotoInfo').textContent = 'Файл не выбран.';
      return;
    }
    if (f.size > MAX_FILE) {
      formMsg('err', 'Файл больше 6 МБ — уменьшите фото и попробуйте снова.');
      input.value = ''; state.pendingFile = null;
      $('fPhotoInfo').textContent = 'Файл не выбран.';
      return;
    }
    state.pendingFile = f;
    formMsg('', '');
    $('fPhotoInfo').textContent = 'Выбрано: ' + f.name + ' (' + Math.max(1, Math.round(f.size / 1024)) + ' КБ). Фото уйдёт в отчёт и PDF.';
  }
  function submitReport(ev) {
    if (ev) ev.preventDefault();
    if (state.busy) return;
    var date = $('fDate').value;
    var text = $('fText').value.replace(/\s+/g, ' ').trim();
    var wk = WEEKS[state.week];
    if (!date || date < wk.start || date > wk.end) { formMsg('err', 'Дата вне выбранной недели — выберите день из списка.'); return; }
    if (text.length < 4) { formMsg('err', 'Напишите, что сделано за день — хотя бы пару слов.'); $('fText').focus(); return; }
    var dup = state.reports.filter(function (r) { return r.date === date; })[0];
    if (dup) { formMsg('err', 'Отчёт за ' + dayLabel(date) + ' уже есть. Дубль не создан — выберите другой день.'); return; }
    if (text.length > MAX_TEXT) text = text.slice(0, MAX_TEXT - 1).replace(/\s+\S*$/, '') + '…';
    state.busy = true;
    try {
      var photos = [];
      if (state.pendingFile) {
        var objUrl = URL.createObjectURL(state.pendingFile);
        state.objects.push(objUrl);
        photos.push({ kind: 'file', src: objUrl });
        ensureFileImage(objUrl);
      }
      var rep = { id: 'u' + (++state.seq), date: date, time: nowTime(), text: text, photos: photos };
      state.reports.push(rep);
      state.reports.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
      state.chat.push({ from: 'foreman', report: rep, time: rep.time });
      state.chat.push({ from: 'bot', time: rep.time, text: photos.length
        ? 'Принято: отчёт за ' + dayLabel(date) + ', 1 фото. Лист недели обновлён.'
        : 'Принято: отчёт за ' + dayLabel(date) + ' без фото. В PDF будет пометка «без фото».' });
      if (state.filter !== 'all' && state.filter !== 'empty') state.filter = 'all';
      closeForm();
      renderAll();
    } finally {
      state.busy = false;
    }
  }
  function setWeek(idx) {
    if (idx < 0 || idx >= WEEKS.length) return;
    state.week = idx;
    state.filter = 'all';
    closeForm();
    renderAll();
  }

  /* ---------- PDF и предпросмотр того же листа ---------- */
  function buildSheetCanvas() {
    return ensureImages().then(function () {
      var wk = WEEKS[state.week];
      var wkReps = state.reports.filter(function (r) { return r.date >= wk.start && r.date <= wk.end; });
      return window.SHEET.renderSheet({
        days: daysOfWeek(wk), reports: wkReps, weekLabel: wk.label, monthGen: wk.monthGen,
        images: { sprite: spriteImg, files: fileImgs }
      });
    });
  }
  function downloadPdf() {
    var btn = $('downloadPdf');
    if (btn.disabled) return;
    btn.disabled = true;
    buildSheetCanvas().then(function (cv) {
      var pdf = window.SHEET.canvasToPdfBytes(cv);
      var blob = new Blob([pdf], { type: 'application/pdf' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'hod-rabot-' + WEEKS[state.week].start + '.pdf';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }).catch(function (e) { console.error(e); }).then(function () { btn.disabled = false; });
  }
  function openPreview() {
    var modal = $('previewModal');
    modal.hidden = false;
    state.previewOpen = true;
    var holder = $('previewSheet');
    holder.innerHTML = '';
    holder.appendChild(el('div', 'modal__loading', 'Собираем лист A4…'));
    buildSheetCanvas().then(function (cv) {
      if (modal.hidden) return;
      holder.innerHTML = '';
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', 'Предпросмотр листа A4: журнал недели ' + WEEKS[state.week].label);
      holder.appendChild(cv);
    }).catch(function (e) { console.error(e); });
  }
  function closePreview() {
    $('previewModal').hidden = true;
    $('previewSheet').innerHTML = '';
    state.previewOpen = false;
  }
  function resetDemo() {
    state.objects.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) { /* ignore */ } });
    state.objects = [];
    fileImgs = {};
    state.reports = seedReports();
    state.chat = seedChat();
    state.week = ACTIVE_WEEK;
    state.filter = 'all';
    state.seq = 0;
    state.busy = false;
    state.pendingFile = null;
    closeForm();
    closePreview();
    renderAll();
  }

  window.OTCHET = {
    ready: false,
    getState: function () {
      return {
        week: state.week, weekLabel: WEEKS[state.week].label, filter: state.filter,
        previewOpen: state.previewOpen,
        reports: state.reports.map(function (r) {
          return { date: r.date, time: r.time, text: r.text,
            photos: r.photos.map(function (p) { return p.kind === 'sprite' ? ('sprite:' + p.idx) : 'file'; }) };
        }),
        chatCount: state.chat.length,
        chat: state.chat.map(function (m) { return m.report ? ('report:' + m.report.date) : ('bot:' + m.text); })
      };
    },
    days: function () { return daysOfWeek(WEEKS[state.week]); },
    buildSheetCanvas: buildSheetCanvas,
    sheetDataUrl: function () { return buildSheetCanvas().then(function (cv) { return cv.toDataURL('image/jpeg', 0.92); }); },
    photoRects: function () {
      var a = [], w = spriteImg.naturalWidth || 1536, h = spriteImg.naturalHeight || 1024;
      for (var i = 0; i < 4; i++) a.push(window.SHEET.photoRect(i, w, h));
      return a;
    },
    resetDemo: resetDemo
  };

  function init() {
    state.reports = seedReports();
    state.chat = seedChat();
    spriteImg.addEventListener('error', function () { spriteReady = true; window.OTCHET.ready = true; });
    if (spriteImg.complete && spriteImg.naturalWidth) { spriteReady = true; window.OTCHET.ready = true; }
    $('prevWeek').addEventListener('click', function () { setWeek(state.week - 1); });
    $('nextWeek').addEventListener('click', function () { setWeek(state.week + 1); });
    $('openForm').addEventListener('click', openForm);
    $('fCancel').addEventListener('click', closeForm);
    $('reportForm').addEventListener('submit', submitReport);
    $('fDate').addEventListener('change', syncDateHint);
    $('fText').addEventListener('input', function () { $('fCount').textContent = String($('fText').value.length); });
    $('fPhoto').addEventListener('change', onFileChange);
    document.querySelector('.filters').addEventListener('click', function (ev) {
      var chip = ev.target.closest ? ev.target.closest('.chip') : null;
      if (!chip) return;
      state.filter = chip.dataset.filter;
      renderJournal();
    });
    $('warning').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-act="shownophoto"]') : null;
      if (!b) return;
      state.filter = 'nophoto';
      renderJournal();
    });
    $('reset').addEventListener('click', resetDemo);
    $('downloadPdf').addEventListener('click', downloadPdf);
    $('modalDownload').addEventListener('click', downloadPdf);
    $('openPreview').addEventListener('click', openPreview);
    $('modalClose').addEventListener('click', closePreview);
    $('previewModal').addEventListener('click', function (ev) { if (ev.target === $('previewModal')) closePreview(); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && state.previewOpen) closePreview(); });
    renderAll();
  }

  init();
})();
