/* Разбор книги Excel (.xlsx) без внешних библиотек.
 * Публичный API: window.TC = { initial, read }; read(file) -> Promise<{lots, errors}>.
 * ZIP: оглавление в конце файла + DecompressionStream('deflate-raw') с лимитами.
 * XML: DOMParser, sharedStrings и inlineStr, числа, первый лист книги.
 */
(function (root) {
  'use strict';

  var COLUMNS = ['Номер', 'Площадь', 'Цена', 'Арендатор'];
  var MIN_ID = 101;
  var MAX_ID = 112;
  var MAX_FILE_BYTES = 12 * 1024 * 1024;
  var MAX_XML_BYTES = 6 * 1024 * 1024;
  var MAX_TOTAL_BYTES = 16 * 1024 * 1024;
  var MAX_ENTRIES = 512;
  var MAX_ROWS = 2000;

  // Те же строки, что в cases/karta-tc/sample.xlsx: [номер строки, 4 ячейки].
  var SAMPLE_ROWS = [
    { row: 2, cells: [101, 45, 9000000, 'Кофейня'] },
    { row: 3, cells: [102, 38, 7600000, 'Аптека'] },
    { row: 4, cells: [103, 52, 10660000, 'Цветы'] },
    { row: 5, cells: [104, 48, 9840000, 'Пекарня'] },
    { row: 6, cells: [105, 64, 12800000, 'Мята'] },
    { row: 7, cells: [106, 72, 14040000, 'Спорттовары'] },
    { row: 8, cells: [107, 85, 16150000, ''] },
    { row: 9, cells: [108, 58, 11600000, 'Книги'] },
    { row: 10, cells: [109, 120, 22800000, 'Маркет'] },
    { row: 11, cells: [110, 31, 6820000, 'Кофе с собой'] },
    { row: 12, cells: [111, 95, 18050000, 'Обувь'] },
    { row: 13, cells: [112, 66, 13200000, 'Салон связи'] },
    { row: 14, cells: [105, 60, 12500000, 'Мята'] },
    { row: 15, cells: [113, -12, 5400000, ''] }
  ];

  function isBlank(v) {
    return v === null || v === undefined ||
      (typeof v === 'string' && v.replace(/\s+/g, '') === '');
  }

  function parseNumber(v) {
    if (v === null || v === undefined) return NaN;
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    var s = String(v).replace(/[\s\u00a0\u202f\u2009\u2007']/g, '');
    if (s === '') return NaN;
    if (s.indexOf(',') >= 0 && s.indexOf('.') < 0) s = s.replace(',', '.');
    if (!/^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(s)) return NaN;
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  function normalizeText(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/\u00a0/g, ' ').trim();
  }

  // Проверка строк таблицы: возвращает {lots, errors}. Используется и для
  // разобранного файла, и для initial из SAMPLE_ROWS.
  function validateRows(rows) {
    var lots = [];
    var errors = [];
    var seen = {};

    rows.forEach(function (item) {
      var rowNum = item.row;
      var cells = item.cells || [];
      var flags = item.flags || {};
      var idRaw = cells[0];
      var areaRaw = cells[1];
      var priceRaw = cells[2];
      var tenantRaw = cells[3];

      function fail(message) {
        errors.push({ row: rowNum, message: 'Строка ' + rowNum + ': ' + message });
      }

      if (flags.formula) {
        fail('формулы не допускаются — нужны готовые значения');
        return;
      }
      if (flags.extra) {
        fail('лишние столбцы — в таблице только «Номер», «Площадь», «Цена», «Арендатор»');
        return;
      }
      if (flags.errorCell) {
        fail('в ячейке ошибка Excel (' + flags.errorCell + ')');
        return;
      }
      if (flags.badType) {
        fail('ячейка содержит неподдерживаемое значение');
        return;
      }
      if (isBlank(idRaw) && isBlank(areaRaw) && isBlank(priceRaw) && isBlank(tenantRaw)) return;

      if (isBlank(idRaw)) { fail('не указан номер помещения'); return; }
      var id = parseNumber(idRaw);
      if (!isFinite(id) || Math.floor(id) !== id) {
        fail('номер «' + String(idRaw).trim() + '» должен быть целым числом');
        return;
      }

      if (isBlank(areaRaw)) { fail('не указана площадь помещения ' + id); return; }
      var area = parseNumber(areaRaw);
      if (!isFinite(area)) {
        fail('площадь «' + String(areaRaw).trim() + '» должна быть числом');
        return;
      }
      if (area <= 0) {
        fail('площадь помещения ' + id + ' должна быть больше нуля');
        return;
      }

      if (isBlank(priceRaw)) { fail('не указана цена помещения ' + id); return; }
      var price = parseNumber(priceRaw);
      if (!isFinite(price)) {
        fail('цена «' + String(priceRaw).trim() + '» должна быть числом');
        return;
      }
      if (price <= 0) {
        fail('цена помещения ' + id + ' должна быть больше нуля');
        return;
      }

      if (seen[id] !== undefined) {
        fail('номер ' + id + ' уже указан в строке ' + seen[id]);
        return;
      }
      if (id < MIN_ID || id > MAX_ID) {
        fail('номер ' + id + ' не поддерживается: на плане помещения ' + MIN_ID + '–' + MAX_ID);
        return;
      }
      seen[id] = rowNum;
      var tenant = isBlank(tenantRaw) ? '' : normalizeText(tenantRaw);
      lots.push({ id: id, area: area, price: price, tenant: tenant });
    });

    return { lots: lots, errors: errors };
  }

  var initial = validateRows(SAMPLE_ROWS);

  // ===== ZIP =====
  var utf8Decoder = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;

  function decodeUtf8(bytes) {
    if (!utf8Decoder) throw new Error('Браузер не умеет читать текст UTF-8');
    return utf8Decoder.decode(bytes);
  }

  function findZipEntries(u8) {
    if (u8.length < 22) {
      throw new Error('Файл не является книгой Excel (.xlsx): файл слишком мал или повреждён');
    }
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var eocd = -1;
    var min = Math.max(0, u8.length - 22 - 65535);
    for (var i = u8.length - 22; i >= min; i--) {
      if (u8[i] === 0x50 && u8[i + 1] === 0x4b && u8[i + 2] === 0x05 && u8[i + 3] === 0x06) {
        var clen = dv.getUint16(i + 20, true);
        if (i + 22 + clen <= u8.length) { eocd = i; break; }
      }
    }
    if (eocd < 0) {
      throw new Error('Файл не является книгой Excel (.xlsx): не найден ZIP-контейнер');
    }
    var disk = dv.getUint16(eocd + 4, true);
    var cdDisk = dv.getUint16(eocd + 6, true);
    var count = dv.getUint16(eocd + 10, true);
    var cdSize = dv.getUint32(eocd + 12, true);
    var cdOffset = dv.getUint32(eocd + 16, true);
    if (disk !== 0 || cdDisk !== 0) {
      throw new Error('Файл Excel повреждён: многотомный архив не поддерживается');
    }
    if (count === 0xffff || cdOffset === 0xffffffff || cdSize === 0xffffffff) {
      throw new Error('Файл Excel слишком большой: формат ZIP64 не поддерживается');
    }
    if (count > MAX_ENTRIES) {
      throw new Error('Файл Excel слишком большой: слишком много частей архива (' + count + ')');
    }
    if (cdOffset + cdSize > eocd || cdOffset > u8.length) {
      throw new Error('Файл Excel повреждён: неверное оглавление архива');
    }
    var entries = {};
    var byLower = {};
    var p = cdOffset;
    for (var n = 0; n < count; n++) {
      if (p + 46 > eocd || dv.getUint32(p, true) !== 0x02014b50) {
        throw new Error('Файл Excel повреждён: неверная запись оглавления архива');
      }
      var flags = dv.getUint16(p + 8, true);
      var method = dv.getUint16(p + 10, true);
      var compSize = dv.getUint32(p + 20, true);
      var uncompSize = dv.getUint32(p + 24, true);
      var nameLen = dv.getUint16(p + 28, true);
      var extraLen = dv.getUint16(p + 30, true);
      var commLen = dv.getUint16(p + 32, true);
      var localOff = dv.getUint32(p + 42, true);
      if (p + 46 + nameLen + extraLen + commLen > eocd) {
        throw new Error('Файл Excel повреждён: обрезано имя части архива');
      }
      var name = decodeUtf8(u8.subarray(p + 46, p + 46 + nameLen))
        .replace(/\\/g, '/').replace(/^\/+/, '');
      var entry = {
        name: name, flags: flags, method: method,
        compSize: compSize, uncompSize: uncompSize, localOff: localOff
      };
      entries[name] = entry;
      byLower[name.toLowerCase()] = entry;
      p += 46 + nameLen + extraLen + commLen;
    }
    if (!byLower['xl/workbook.xml']) {
      throw new Error('Файл не является книгой Excel (.xlsx): нет описания книги');
    }
    return { entries: entries, byLower: byLower };
  }

  async function inflateRaw(data, cap) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('Браузер не умеет распаковывать xlsx: откройте файл в современном Chrome, Edge или Firefox');
    }
    var stream;
    try {
      stream = new DecompressionStream('deflate-raw');
    } catch (e) {
      throw new Error('Браузер не поддерживает распаковку deflate для xlsx');
    }
    var writer = stream.writable.getWriter();
    var writeDone = writer.write(data).then(function () {
      return writer.close();
    }).catch(function () {});
    var reader = stream.readable.getReader();
    var chunks = [];
    var total = 0;
    try {
      while (true) {
        var res = await reader.read();
        if (res.done) break;
        total += res.value.length;
        if (total > cap) {
          try { await reader.cancel(); } catch (e2) { /* уже закрыт */ }
          throw new Error('Файл Excel слишком большой после распаковки');
        }
        chunks.push(res.value);
      }
    } catch (e) {
      if (e && typeof e.message === 'string' && e.message.indexOf('слишком большой') >= 0) throw e;
      throw new Error('Файл Excel повреждён: не удалось распаковать данные');
    } finally {
      try { await writeDone; } catch (e3) { /* поток уже закрыт */ }
    }
    var out = new Uint8Array(total);
    var off = 0;
    for (var i = 0; i < chunks.length; i++) {
      out.set(chunks[i], off);
      off += chunks[i].length;
    }
    return out;
  }
  async function readZipEntry(zip, u8, entry, cap) {
    if ((entry.flags & 1) === 1) {
      throw new Error('Файл Excel защищён паролем — такие книги не поддерживаются');
    }
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var p = entry.localOff;
    if (p + 30 > u8.length || dv.getUint32(p, true) !== 0x04034b50) {
      throw new Error('Файл Excel повреждён: неверная запись «' + entry.name + '»');
    }
    var nameLen = dv.getUint16(p + 26, true);
    var extraLen = dv.getUint16(p + 28, true);
    var start = p + 30 + nameLen + extraLen;
    var end = start + entry.compSize;
    if (end > u8.length || start > u8.length) {
      throw new Error('Файл Excel повреждён: данные «' + entry.name + '» выходят за границы файла');
    }
    if (entry.compSize > MAX_FILE_BYTES) {
      throw new Error('Файл Excel слишком большой после распаковки');
    }
    var raw = u8.subarray(start, end);
    if (entry.method === 0) {
      if (raw.length > cap) throw new Error('Файл Excel слишком большой после распаковки');
      return raw;
    }
    if (entry.method !== 8) {
      throw new Error('Файл Excel использует неподдерживаемый способ сжатия');
    }
    if (entry.uncompSize > cap) {
      throw new Error('Файл Excel слишком большой после распаковки');
    }
    return await inflateRaw(raw, cap);
  }

  async function readLimited(zip, u8, name, cap, state) {
    var entry = zip.entries[name] || zip.byLower[String(name).toLowerCase()];
    if (!entry) return null;
    var left = MAX_TOTAL_BYTES - state.total;
    if (left <= 0) throw new Error('Файл Excel слишком большой после распаковки');
    var bytes = await readZipEntry(zip, u8, entry, Math.min(cap, left));
    state.total += bytes.length;
    return bytes;
  }

  // ===== XML =====
  function parseXml(bytes, what) {
    var text = decodeUtf8(bytes);
    var doc;
    try {
      doc = new DOMParser().parseFromString(text, 'application/xml');
    } catch (e) {
      doc = null;
    }
    if (!doc || !doc.documentElement ||
        doc.getElementsByTagName('parsererror').length ||
        doc.getElementsByTagNameNS('*', 'parsererror').length) {
      throw new Error('Файл Excel повреждён: не удалось прочитать XML (' + what + ')');
    }
    return doc;
  }

  function allByLocal(node, name) {
    var list = node.getElementsByTagNameNS('*', name);
    var out = [];
    for (var i = 0; i < list.length; i++) out.push(list[i]);
    return out;
  }

  function childrenByLocal(node, name) {
    var out = [];
    var ch = node.childNodes || [];
    for (var i = 0; i < ch.length; i++) {
      if (ch[i].nodeType === 1 && ch[i].localName === name) out.push(ch[i]);
    }
    return out;
  }

  function collectText(node) {
    var ts = allByLocal(node, 't');
    var s = '';
    for (var i = 0; i < ts.length; i++) {
      var par = ts[i].parentNode;
      if (par && par.localName === 'rPh') continue;
      s += ts[i].textContent || '';
    }
    return s;
  }

  function parseSharedStrings(bytes) {
    var doc = parseXml(bytes, 'общие строки');
    var sis = allByLocal(doc, 'si');
    var out = [];
    for (var i = 0; i < sis.length; i++) out.push(collectText(sis[i]));
    return out;
  }

  // ===== Лист и таблица =====
  var REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

  function findSheetPath(wbDoc, relsDoc) {
    var sheets = allByLocal(wbDoc, 'sheet');
    if (!sheets.length) throw new Error('Книга Excel не содержит листов');
    var rels = {};
    if (relsDoc) {
      var list = allByLocal(relsDoc, 'Relationship');
      for (var i = 0; i < list.length; i++) {
        var id = list[i].getAttribute('Id');
        if (id) {
          rels[id] = {
            target: list[i].getAttribute('Target') || '',
            type: list[i].getAttribute('Type') || ''
          };
        }
      }
    }
    var first = sheets[0];
    var rid = null;
    try { rid = first.getAttributeNS(REL_NS, 'id'); } catch (e) { rid = null; }
    if (!rid) rid = first.getAttribute('r:id');
    var target = rid && rels[rid] ? rels[rid].target : '';
    if (!target) {
      for (var key in rels) {
        if (Object.prototype.hasOwnProperty.call(rels, key) &&
            /\/worksheet$/.test(rels[key].type)) {
          target = rels[key].target;
          break;
        }
      }
    }
    if (!target) throw new Error('Файл Excel повреждён: не найден первый лист книги');
    target = target.replace(/\\/g, '/');
    if (target.charAt(0) === '/') return target.replace(/^\/+/, '');
    var parts = [];
    ('xl/' + target).split('/').forEach(function (seg) {
      if (seg === '..') parts.pop();
      else if (seg && seg !== '.') parts.push(seg);
    });
    return parts.join('/');
  }

  function colFromRef(ref) {
    var m = /^([A-Za-z]+)\d+$/.exec(String(ref || ''));
    if (!m) return -1;
    var s = m[1].toUpperCase();
    var n = 0;
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
    return n - 1;
  }

  function readSheetRow(rowEl, rowNum, shared) {
    var cells = [null, null, null, null];
    var flags = { formula: false, extra: false, errorCell: '', badType: false };
    var col = -1;
    var cellEls = childrenByLocal(rowEl, 'c');
    for (var i = 0; i < cellEls.length; i++) {
      var c = cellEls[i];
      var ref = c.getAttribute('r');
      var ci = ref ? colFromRef(ref) : col + 1;
      if (ci < 0) {
        throw new Error('Файл Excel повреждён: неверный адрес ячейки «' + ref + '»');
      }
      col = ci;
      var hasF = childrenByLocal(c, 'f').length > 0;
      if (hasF) flags.formula = true;
      var t = c.getAttribute('t') || 'n';
      var vEl = childrenByLocal(c, 'v')[0];
      var isEl = childrenByLocal(c, 'is')[0];
      var raw = vEl ? (vEl.textContent || '') : null;
      var val;
      if (t === 'inlineStr') {
        val = isEl ? collectText(isEl) : '';
        if (val === '') val = null;
      } else if (raw === null || raw === '') {
        val = null;
      } else if (t === 's') {
        var idx = parseInt(raw, 10);
        if (!isFinite(idx) || idx < 0 || idx >= shared.length) {
          throw new Error('Файл Excel повреждён: не найдена строка текста №' + raw);
        }
        val = shared[idx];
      } else if (t === 'str') {
        val = raw;
      } else if (t === 'b' || t === 'd') {
        flags.badType = true;
        val = raw;
      } else if (t === 'e') {
        flags.errorCell = raw;
        val = raw;
      } else {
        var num = Number(raw);
        if (!isFinite(num)) {
          flags.badType = true;
          val = raw;
        } else {
          val = num;
        }
      }
      var nonEmpty = !isBlank(val);
      if (ci < 4) {
        if (cells[ci] === null || nonEmpty) cells[ci] = val;
      } else if (nonEmpty || hasF) {
        flags.extra = true;
      }
    }
    return { row: rowNum, cells: cells, flags: flags };
  }
  function parseSheet(bytes, shared) {
    var doc = parseXml(bytes, 'лист книги');
    var rowEls = allByLocal(doc, 'row');
    if (!rowEls.length) throw new Error('Файл Excel пуст: нет ни заголовков, ни данных');
    if (rowEls.length > MAX_ROWS) {
      throw new Error('В файле слишком много строк: допустимо не более ' + MAX_ROWS);
    }
    var rows = [];
    var prevRow = 0;
    for (var i = 0; i < rowEls.length; i++) {
      var rAttr = parseInt(rowEls[i].getAttribute('r'), 10);
      var rowNum = isFinite(rAttr) && rAttr > 0 ? rAttr : prevRow + 1;
      prevRow = rowNum;
      rows.push(readSheetRow(rowEls[i], rowNum, shared));
    }
    return rows;
  }

  function parseTable(parsedRows) {
    var start = -1;
    for (var i = 0; i < parsedRows.length; i++) {
      var r = parsedRows[i];
      var any = r.flags.formula || r.flags.extra || r.flags.errorCell || r.flags.badType;
      for (var j = 0; j < 4 && !any; j++) if (!isBlank(r.cells[j])) any = true;
      if (any) { start = i; break; }
    }
    if (start < 0) throw new Error('Файл Excel пуст: нет ни заголовков, ни данных');

    var header = parsedRows[start];
    var wrong = 'Неверные заголовки таблицы: ожидаются «' + COLUMNS.join('», «') + '»';
    if (header.flags.formula || header.flags.errorCell || header.flags.badType) {
      throw new Error(wrong + ', а в заголовке формула или ошибка');
    }
    if (header.flags.extra) {
      throw new Error(wrong + ', а в заголовке лишние столбцы');
    }
    var names = header.cells.map(function (v) {
      return isBlank(v) ? '' : String(v).replace(/\s+/g, ' ').trim();
    });
    var ok = names.length === 4;
    for (var k = 0; k < COLUMNS.length && ok; k++) {
      if (names[k] !== COLUMNS[k]) ok = false;
    }
    if (!ok) {
      throw new Error(wrong + ', а в файле «' +
        names.map(function (n) { return n || '—'; }).join('», «') + '»');
    }

    var dataRows = [];
    for (var n = start + 1; n < parsedRows.length; n++) {
      var row = parsedRows[n];
      var keep = row.flags.formula || row.flags.extra || row.flags.errorCell || row.flags.badType;
      for (var m = 0; m < 4 && !keep; m++) if (!isBlank(row.cells[m])) keep = true;
      if (keep) dataRows.push(row);
    }
    if (!dataRows.length) {
      throw new Error('В файле нет ни одной строки с помещениями — добавьте данные под заголовком');
    }
    return dataRows;
  }

  async function parseWorkbook(u8) {
    var zip = findZipEntries(u8);
    var state = { total: 0 };
    var wbBytes = await readLimited(zip, u8, 'xl/workbook.xml', MAX_XML_BYTES, state);
    var wbDoc = parseXml(wbBytes, 'описание книги');
    var relsBytes = await readLimited(zip, u8, 'xl/_rels/workbook.xml.rels', MAX_XML_BYTES, state);
    var relsDoc = relsBytes ? parseXml(relsBytes, 'связи книги') : null;
    var sheetPath = findSheetPath(wbDoc, relsDoc);
    var sheetBytes = await readLimited(zip, u8, sheetPath, MAX_XML_BYTES, state);
    if (!sheetBytes) {
      throw new Error('Файл Excel повреждён: не найден лист книги «' + sheetPath + '»');
    }
    var ssBytes = await readLimited(zip, u8, 'xl/sharedStrings.xml', MAX_XML_BYTES, state);
    var shared = ssBytes ? parseSharedStrings(ssBytes) : [];
    var parsedRows = parseSheet(sheetBytes, shared);
    return parseTable(parsedRows);
  }

  if (typeof module === 'object' && module && module.exports) {
    module.exports = { initial: initial, read: read, validateRows: validateRows };
  }
  if (root) root.TC = { initial: initial, read: read };

  async function read(file) {
    if (!file || typeof file.arrayBuffer !== 'function') {
      throw new Error('Файл не выбран: прикрепите книгу Excel (.xlsx)');
    }
    if (typeof file.size === 'number' && file.size > MAX_FILE_BYTES) {
      throw new Error('Файл слишком большой: допустимо не более ' +
        Math.round(MAX_FILE_BYTES / 1048576) + ' МБ');
    }
    var u8;
    try {
      u8 = new Uint8Array(await file.arrayBuffer());
    } catch (e) {
      throw new Error('Не удалось прочитать файл — попробуйте ещё раз');
    }
    if (u8.length > MAX_FILE_BYTES) {
      throw new Error('Файл слишком большой: допустимо не более ' +
        Math.round(MAX_FILE_BYTES / 1048576) + ' МБ');
    }
    var rows = await parseWorkbook(u8);
    return validateRows(rows);
  }
})(typeof window !== 'undefined' ? window : null);
