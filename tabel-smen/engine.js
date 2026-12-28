(function (global) {
  'use strict';

  var TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
  var DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function isInt(v) {
    return isNum(v) && Math.floor(v) === v;
  }

  // Календарный номер дня без Date и без часового пояса.
  function daysFromCivil(y, m, d) {
    y -= m <= 2 ? 1 : 0;
    var era = Math.floor(y / 400);
    var yoe = y - era * 400;
    var doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
    var doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
    return era * 146097 + doe - 719468;
  }

  function daysInMonth(y, m) {
    if (m === 2) {
      return ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 29 : 28;
    }
    if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
    return 31;
  }

  function parseDate(s) {
    if (typeof s !== 'string') return null;
    var m = DATE_RE.exec(s);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12) return null;
    if (d < 1 || d > daysInMonth(y, mo)) return null;
    return daysFromCivil(y, mo, d);
  }

  function parseTime(s) {
    if (typeof s !== 'string') return null;
    var m = TIME_RE.exec(s);
    if (!m) return null;
    return (+m[1]) * 60 + (+m[2]);
  }

  function personKey(name) {
    return String(name).trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function isEmptyMark(v) {
    return v === '' || v === null || v === undefined;
  }

  // Проверка одной смены. Возвращает ok + расчётные минуты или причину.
  function inspect(shift) {
    if (!shift || typeof shift !== 'object' || Array.isArray(shift)) {
      return { ok: false, reason: 'некорректная запись смены' };
    }
    if (typeof shift.name !== 'string' || !shift.name.trim()) {
      return { ok: false, reason: 'не указан сотрудник' };
    }
    var day = parseDate(shift.date);
    if (day === null) {
      return { ok: false, reason: 'неверная дата смены' };
    }
    if (typeof shift.next !== 'boolean') {
      return { ok: false, reason: 'не указан признак перехода через полночь' };
    }
    if (!isNum(shift.rate) || shift.rate < 0) {
      return { ok: false, reason: 'некорректная ставка' };
    }
    if (!isInt(shift.breakMin) || shift.breakMin < 0) {
      return { ok: false, reason: 'некорректная длительность перерыва' };
    }
    if (isEmptyMark(shift.start)) {
      return { ok: false, reason: 'нет отметки прихода' };
    }
    var st = parseTime(shift.start);
    if (st === null) {
      return { ok: false, reason: 'неверный формат времени прихода' };
    }
    if (isEmptyMark(shift.end)) {
      return { ok: false, reason: 'нет отметки ухода' };
    }
    var en = parseTime(shift.end);
    if (en === null) {
      return { ok: false, reason: 'неверный формат времени ухода' };
    }
    var startAbs = day * 1440 + st;
    var endAbs = (day + (shift.next ? 1 : 0)) * 1440 + en;
    if (endAbs <= startAbs) {
      return { ok: false, reason: 'время ухода не позже времени прихода' };
    }
    var duration = endAbs - startAbs;
    if (duration > 1440) {
      return { ok: false, reason: 'смена длиннее 24 часов' };
    }
    var bStartAbs = null;
    var bEndAbs = null;
    if (shift.breakMin > 0) {
      if (isEmptyMark(shift.breakStart)) {
        return { ok: false, reason: 'не указано начало перерыва' };
      }
      var bs = parseTime(shift.breakStart);
      if (bs === null) {
        return { ok: false, reason: 'неверный формат времени начала перерыва' };
      }
      // Перерыв раньше начала смены по часам относится к следующему дню.
      var rel = bs < st ? bs + 1440 : bs;
      bStartAbs = day * 1440 + rel;
      bEndAbs = bStartAbs + shift.breakMin;
      if (bStartAbs < startAbs || bEndAbs > endAbs) {
        return { ok: false, reason: 'перерыв выходит за границы смены' };
      }
    }
    var paid = duration - shift.breakMin;
    var midnight = (day + 1) * 1440;
    var before = paid;
    if (endAbs > midnight) {
      var beforeRaw = midnight - startAbs;
      var breakBefore = 0;
      if (bStartAbs !== null) {
        var ov = Math.min(bEndAbs, midnight) - Math.max(bStartAbs, startAbs);
        if (ov > 0) breakBefore = ov;
      }
      before = beforeRaw - breakBefore;
    }
    var after = paid - before;
    return {
      ok: true,
      reason: '',
      startAbs: startAbs,
      endAbs: endAbs,
      minutes: paid,
      before: before,
      after: after,
      rate: shift.rate,
      person: personKey(shift.name)
    };
  }

  // Копейки за смену: целые числа, округление половины вверх.
  function payCents(minutes, rate) {
    var rateCents = Math.round(rate * 100);
    var num = minutes * rateCents;
    return Math.floor((2 * num + 60) / 120);
  }

  function calc(input) {
    var list = Array.isArray(input) ? input : [];
    var n = list.length;
    var states = new Array(n);
    var i;
    for (i = 0; i < n; i++) {
      states[i] = inspect(list[i]);
    }
    // Дубль кода среди корректных строк: остаётся первая.
    var seenIds = {};
    for (i = 0; i < n; i++) {
      if (!states[i].ok) continue;
      var id = list[i].id;
      if (typeof id === 'string' && id.trim() !== '') {
        if (Object.prototype.hasOwnProperty.call(seenIds, id)) {
          states[i] = { ok: false, reason: 'дубль смены: повторяется код' };
        } else {
          seenIds[id] = i;
        }
      }
    }
    // Хронологический обход: пересечение блокирует более позднюю смену.
    var order = [];
    for (i = 0; i < n; i++) if (states[i].ok) order.push(i);
    order.sort(function (a, b) {
      if (states[a].startAbs !== states[b].startAbs) return states[a].startAbs - states[b].startAbs;
      return a - b;
    });
    var accepted = {};
    for (var k = 0; k < order.length; k++) {
      var idx = order[k];
      var cur = states[idx];
      var prevList = accepted[cur.person] || [];
      var reason = '';
      var j;
      for (j = 0; j < prevList.length; j++) {
        if (prevList[j].startAbs === cur.startAbs && prevList[j].endAbs === cur.endAbs) {
          reason = 'дубль смены';
          break;
        }
      }
      if (!reason) {
        for (j = 0; j < prevList.length; j++) {
          if (prevList[j].startAbs < cur.endAbs && cur.startAbs < prevList[j].endAbs) {
            reason = 'пересечение смен';
            break;
          }
        }
      }
      if (reason) {
        states[idx] = { ok: false, reason: reason };
      } else {
        if (!accepted[cur.person]) accepted[cur.person] = [];
        accepted[cur.person].push(cur);
      }
    }
    var rows = new Array(n);
    var totalMinutes = 0;
    var totalCents = 0;
    var approved = 0;
    var issues = 0;
    for (i = 0; i < n; i++) {
      var src = list[i];
      var row = {};
      if (src && typeof src === 'object' && !Array.isArray(src)) {
        for (var key in src) {
          if (Object.prototype.hasOwnProperty.call(src, key)) row[key] = src[key];
        }
      }
      var st = states[i];
      if (st.ok) {
        var cents = payCents(st.minutes, st.rate);
        row.ok = true;
        row.reason = '';
        row.minutes = st.minutes;
        row.before = st.before;
        row.after = st.after;
        row.pay = cents / 100;
        totalMinutes += st.minutes;
        totalCents += cents;
        approved++;
      } else {
        row.ok = false;
        row.reason = st.reason || 'спорная смена';
        row.minutes = 0;
        row.before = 0;
        row.after = 0;
        row.pay = 0;
        issues++;
      }
      rows[i] = row;
    }
    return {
      rows: rows,
      minutes: totalMinutes,
      pay: totalCents / 100,
      issues: issues,
      approved: approved
    };
  }

  function text(v) {
    return (v === null || v === undefined) ? '' : String(v);
  }

  function fmtNum(v) {
    if (typeof v === 'number' && isFinite(v)) return String(v).replace('.', ',');
    return text(v);
  }

  function fmtMoney(cents) {
    var sign = cents < 0 ? '-' : '';
    var a = Math.abs(cents);
    var rub = Math.floor(a / 100);
    var kop = a % 100;
    return sign + rub + ',' + (kop < 10 ? '0' : '') + kop;
  }

  function csvCell(v) {
    var s = text(v);
    if (/[";\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  var CSV_HEAD = ['Статус', 'Причина', 'Код', 'Сотрудник', 'Роль', 'Дата',
    'План с', 'План до', 'Приход', 'Уход', 'На следующий день',
    'Начало перерыва', 'Перерыв, мин', 'Ставка, ₽/ч', 'Минуты',
    'До полуночи', 'После полуночи', 'Оплата, ₽'];

  function csv(input) {
    var res = calc(input);
    var lines = [CSV_HEAD.join(';')];
    for (var i = 0; i < res.rows.length; i++) {
      var r = res.rows[i];
      var cells = [
        r.ok ? 'Принята' : 'Спорная',
        r.ok ? '' : r.reason,
        r.id, r.name, r.role, r.date, r.planStart, r.planEnd,
        r.start, r.end, r.next === true ? 'да' : 'нет', r.breakStart,
        fmtNum(r.breakMin), fmtNum(r.rate),
        r.ok ? String(r.minutes) : '0',
        r.ok ? String(r.before) : '0',
        r.ok ? String(r.after) : '0',
        r.ok ? fmtMoney(Math.round(r.pay * 100)) : ''
      ];
      lines.push(cells.map(csvCell).join(';'));
    }
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  function mk(id, name, role, date, rate, planStart, planEnd, start, end, next, breakStart, breakMin) {
    return {
      id: id, name: name, role: role, date: date, rate: rate,
      planStart: planStart, planEnd: planEnd,
      start: start, end: end, next: next,
      breakStart: breakStart, breakMin: breakMin
    };
  }

  function seed() {
    return [
      mk('night', 'Вера Орлова', 'Пекарь', '2026-12-15', 480, '21:30', '06:30', '21:30', '06:30', true, '01:00', 30),
      mk('missing', 'Игорь Ковалёв', 'Пекарь', '2026-12-16', 420, '08:00', '17:00', '08:00', '', false, '12:00', 60),
      mk('clash', 'Вера Орлова', 'Пекарь', '2026-12-16', 480, '07:00', '12:00', '06:00', '12:00', false, '', 0),
      mk('v14', 'Вера Орлова', 'Пекарь', '2026-12-14', 480, '08:00', '16:00', '08:00', '16:00', false, '12:00', 30),
      mk('v19', 'Вера Орлова', 'Пекарь', '2026-12-19', 480, '21:30', '06:30', '21:30', '06:30', true, '01:00', 30),
      mk('i14', 'Игорь Ковалёв', 'Пекарь', '2026-12-14', 420, '08:00', '17:00', '08:00', '17:00', false, '12:00', 60),
      mk('i17', 'Игорь Ковалёв', 'Пекарь', '2026-12-17', 420, '08:00', '17:00', '08:00', '17:00', false, '12:00', 60),
      mk('i18', 'Игорь Ковалёв', 'Пекарь', '2026-12-18', 420, '21:00', '05:00', '21:00', '05:00', true, '01:00', 30),
      mk('m14', 'Марина Соколова', 'Кассир', '2026-12-14', 400, '09:00', '18:00', '09:00', '18:00', false, '13:00', 60),
      mk('m15', 'Марина Соколова', 'Кассир', '2026-12-15', 400, '09:00', '18:00', '09:00', '18:00', false, '13:00', 60),
      mk('m18', 'Марина Соколова', 'Кассир', '2026-12-18', 400, '09:00', '18:00', '09:00', '18:00', false, '13:00', 60),
      mk('m19', 'Марина Соколова', 'Кассир', '2026-12-19', 400, '10:00', '16:00', '10:00', '16:00', false, '13:00', 30),
      mk('a14', 'Артём Лебедев', 'Кондитер', '2026-12-14', 460, '07:00', '15:30', '07:00', '15:30', false, '11:00', 30),
      mk('a15', 'Артём Лебедев', 'Кондитер', '2026-12-15', 460, '07:00', '15:30', '07:00', '15:30', false, '11:00', 30),
      mk('a17', 'Артём Лебедев', 'Кондитер', '2026-12-17', 460, '07:00', '15:30', '07:00', '15:30', false, '11:00', 30),
      mk('a20', 'Артём Лебедев', 'Кондитер', '2026-12-20', 460, '08:00', '14:00', '08:00', '14:00', false, '11:00', 15),
      mk('o16', 'Ольга Никитина', 'Продавец', '2026-12-16', 390, '10:00', '19:00', '10:00', '19:00', false, '14:00', 60),
      mk('o17', 'Ольга Никитина', 'Продавец', '2026-12-17', 390, '10:00', '19:00', '10:00', '19:00', false, '14:00', 60),
      mk('o19', 'Ольга Никитина', 'Продавец', '2026-12-19', 390, '10:00', '19:00', '10:00', '19:00', false, '14:00', 60),
      mk('o20', 'Ольга Никитина', 'Продавец', '2026-12-20', 390, '09:00', '15:00', '09:00', '15:00', false, '12:00', 30),
      mk('p14', 'Павел Громов', 'Помощник пекаря', '2026-12-14', 380, '14:00', '22:00', '14:00', '22:00', false, '18:00', 30),
      mk('p18', 'Павел Громов', 'Помощник пекаря', '2026-12-18', 380, '08:00', '16:00', '08:00', '16:00', false, '12:00', 30),
      mk('p19', 'Павел Громов', 'Помощник пекаря', '2026-12-19', 380, '14:00', '22:00', '14:00', '22:00', false, '18:00', 30),
      mk('p20', 'Павел Громов', 'Помощник пекаря', '2026-12-20', 380, '08:00', '16:00', '08:00', '16:00', false, '12:00', 30)
    ];
  }

  global.Tabel = { seed: seed, calc: calc, csv: csv };
})(typeof window !== 'undefined' ? window : this);
