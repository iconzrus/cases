/* Поток · документы закупки (браузер, без библиотек и сетевых запросов).
 * Экспорт: window.PotokDocs = { parse, invoice }.
 *   parse(file)   — XLSX (File) -> [{sku, qty}] или Error с русским текстом.
 *   invoice(state)— Promise<Blob application/pdf>, A4, canvas JPEG + xref.
 * Аналог серверного potok/docs_io.py для статической демо-страницы.
 */
(function (root) {
  'use strict';

  var MAX_BYTES = 1024 * 1024;
  var MAX_UNZIPPED = 4 * 1024 * 1024;
  var MAX_ENTRY_BYTES = 2 * 1024 * 1024;
  var MAX_ENTRIES = 64;
  var MAX_ROWS = 500;
  var MAX_QTY = 1000000;
  var SUPPLIER = 'Север Снаб';

  var FONT = 'Arial, "Segoe UI", "Helvetica Neue", sans-serif';
  var MONO = 'Consolas, "Courier New", monospace';

  var PINE = '#214c40';
  var PINE_DARK = '#14352c';
  var LIME = '#c3f35b';
  var INK = '#141a17';
  var MUTED = '#6b766f';
  var SOFT = '#7b857f';
  var ZEBRA = '#f6f9f3';
  var LINE = '#e4e8e3';
  var LINE2 = '#dfe4de';
  var TAG = '#b8cdc4';
  var DOC_DATE = '#d7e2dc';
  var TOTAL_LINE = '#c6d6cf';
  var TOTAL_SEP = '#3d655a';
  var IDX = '#8a948e';
  var FOOTER = '#5d6a63';
  var FOOTER_LINE = '#d8ddd6';

  function u16(view, off) { return view.getUint16(off, true); }
  function u32(view, off) { return view.getUint32(off, true); }

  function decodeXmlBytes(raw) {
    if (raw.length >= 2 && raw[0] === 0xff && raw[1] === 0xfe) {
      return new TextDecoder('utf-16le').decode(raw.subarray(2));
    }
    if (raw.length >= 2 && raw[0] === 0xfe && raw[1] === 0xff) {
      try { return new TextDecoder('utf-16be').decode(raw.subarray(2)); } catch (e) {
        return new TextDecoder('utf-8').decode(raw);
      }
    }
    return new TextDecoder('utf-8').decode(raw);
  }

  function clean(value, limit) {
    var s = String(value === null || value === undefined ? '' : value);
    s = s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    return limit ? s.slice(0, limit) : s;
  }

  function todayRu() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear();
  }

  function money(value) {
    var num = Math.round(Number(value));
    if (!Number.isFinite(num)) num = 0;
    var sign = num < 0 ? '\u2212' : '';
    var digits = String(Math.abs(num));
    var grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
    return sign + grouped + '\u00a0\u20bd';
  }

  function base64ToBytes(b64) {
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function utf16Hex(str) {
    var s = String(str === null || str === undefined ? '' : str);
    var hex = 'FEFF';
    for (var i = 0; i < s.length; i++) {
      hex += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
    }
    return '<' + hex + '>';
  }

  function checkXmlSafety(raw, name) {
    var text = decodeXmlBytes(raw);
    var up = text.toUpperCase();
    if (up.indexOf('<!DOCTYPE') !== -1 || up.indexOf('<!ENTITY') !== -1) {
      throw new Error('XLSX с DTD или ENTITY запрещён: ' + name);
    }
    if (up.indexOf('<?XML-STYLESHEET') !== -1) {
      throw new Error('Внешние XML-инструкции в XLSX запрещены');
    }
    if (/\.rels$/i.test(name)) {
      if (/TargetMode\s*=\s*["']External["']/i.test(text)) {
        throw new Error('Внешние связи в XLSX запрещены');
      }
      var re = /Target\s*=\s*["']([^"']+)["']/gi;
      var m;
      while ((m = re.exec(text))) {
        var target = m[1].trim().toLowerCase();
        if (/^(https?:|file:|ftp:|\/\/|\\\\)/.test(target)) {
          throw new Error('Внешние XML-ссылки в XLSX запрещены');
        }
      }
    }
  }

  async function inflateEntry(buf, start, size, limit) {
    if (size > limit) throw new Error('Файл XLSX слишком большой после распаковки');
    var comp = buf.subarray(start, start + size);
    if (typeof DecompressionStream !== 'function') {
      throw new Error('Браузер не поддерживает распаковку XLSX (DecompressionStream)');
    }
    var stream;
    try {
      stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    } catch (e) {
      throw new Error('Не удалось распаковать XLSX');
    }
    var reader = stream.getReader();
    var chunks = [];
    var total = 0;
    try {
      for (;;) {
        var res = await reader.read();
        if (res.done) break;
        var chunk = res.value;
        total += chunk.byteLength;
        if (total > limit) {
          try { await reader.cancel(); } catch (e2) {}
          throw new Error('Файл XLSX слишком большой после распаковки');
        }
        chunks.push(chunk);
      }
    } catch (e) {
      if (e && typeof e.message === 'string' && e.message.indexOf('слишком большой') !== -1) throw e;
      throw new Error('Не удалось распаковать XLSX');
    }
    var out = new Uint8Array(total);
    var off = 0;
    for (var i = 0; i < chunks.length; i++) {
      out.set(chunks[i], off);
      off += chunks[i].byteLength;
    }
    return out;
  }

  async function loadParts(bytes) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var len = bytes.length;
    var eocd = -1;
    var minPos = Math.max(0, len - 22 - 65535);
    for (var i = len - 22; i >= minPos; i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Файл не является корректным XLSX');
    var diskNo = u16(view, eocd + 4);
    var cdDisk = u16(view, eocd + 6);
    var onDisk = u16(view, eocd + 8);
    var totalEntries = u16(view, eocd + 10);
    var cdSize = u32(view, eocd + 12);
    var cdOffset = u32(view, eocd + 16);
    if (diskNo !== 0 || cdDisk !== 0 || onDisk !== totalEntries) {
      throw new Error('Многодисковые архивы XLSX не поддерживаются');
    }
    if (totalEntries === 0xffff || cdOffset === 0xffffffff || cdSize === 0xffffffff) {
      throw new Error('ZIP64 не поддерживается: файл XLSX слишком большой');
    }
    if (totalEntries > MAX_ENTRIES) throw new Error('Слишком много частей внутри XLSX');
    if (cdOffset + cdSize > len) throw new Error('Файл не является корректным XLSX');

    var parts = new Map();
    var p = cdOffset;
    var declaredTotal = 0;
    var actualTotal = 0;
    for (var n = 0; n < totalEntries; n++) {
      if (p + 46 > len || view.getUint32(p, true) !== 0x02014b50) {
        throw new Error('Файл не является корректным XLSX');
      }
      var flags = u16(view, p + 8);
      var method = u16(view, p + 10);
      var compSize = u32(view, p + 20);
      var uncompSize = u32(view, p + 24);
      var nameLen = u16(view, p + 28);
      var extraLen = u16(view, p + 30);
      var commentLen = u16(view, p + 32);
      var localOff = u32(view, p + 42);
      if (p + 46 + nameLen + extraLen + commentLen > len) {
        throw new Error('Файл не является корректным XLSX');
      }
      var rawName = bytes.subarray(p + 46, p + 46 + nameLen);
      var name = new TextDecoder('utf-8').decode(rawName).replace(/\\/g, '/');
      p += 46 + nameLen + extraLen + commentLen;
      if (flags & 1) throw new Error('Зашифрованные XLSX не поддерживаются');
      if (!name || name.charAt(0) === '/' || name.split('/').indexOf('..') !== -1) {
        throw new Error('Недопустимый путь внутри XLSX');
      }
      if (name.indexOf('xl/externalLinks/') === 0) {
        throw new Error('Внешние XML-ссылки в XLSX запрещены');
      }
      if (name.slice(-1) === '/') continue;
      declaredTotal += uncompSize;
      if (uncompSize > MAX_ENTRY_BYTES || declaredTotal > MAX_UNZIPPED) {
        throw new Error('Файл XLSX слишком большой после распаковки');
      }
      if (localOff + 30 > len || view.getUint32(localOff, true) !== 0x04034b50) {
        throw new Error('Файл не является корректным XLSX');
      }
      if (u16(view, localOff + 6) & 1) throw new Error('Зашифрованные XLSX не поддерживаются');
      var lMethod = u16(view, localOff + 8);
      var dataStart = localOff + 30 + u16(view, localOff + 26) + u16(view, localOff + 28);
      if (dataStart + compSize > len) throw new Error('Файл не является корректным XLSX');
      var limit = Math.min(MAX_ENTRY_BYTES, MAX_UNZIPPED - actualTotal);
      var raw;
      if (lMethod === 0 && method === 0) {
        if (compSize > limit) throw new Error('Файл XLSX слишком большой после распаковки');
        raw = bytes.slice(dataStart, dataStart + compSize);
      } else if (lMethod === 8 && method === 8) {
        raw = await inflateEntry(bytes, dataStart, compSize, limit);
      } else {
        throw new Error('Неподдерживаемый способ сжатия в XLSX');
      }
      actualTotal += raw.length;
      if (actualTotal > MAX_UNZIPPED) throw new Error('Файл XLSX слишком большой после распаковки');
      if (/\.(xml|rels)$/i.test(name)) checkXmlSafety(raw, name);
      parts.set(name, raw);
    }
    return parts;
  }

  function ln(el) { return String((el && (el.localName || el.nodeName)) || '').split(':').pop(); }

  function allByLocal(rootNode, name) {
    var out = [];
    if (!rootNode || !rootNode.getElementsByTagName) return out;
    var all = rootNode.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) if (ln(all[i]) === name) out.push(all[i]);
    return out;
  }

  function firstByLocal(rootNode, name) {
    if (!rootNode || !rootNode.getElementsByTagName) return null;
    var all = rootNode.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) if (ln(all[i]) === name) return all[i];
    return null;
  }

  function childrenByLocal(node, name) {
    var out = [];
    if (!node) return out;
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 1 && (!name || ln(c) === name)) out.push(c);
    }
    return out;
  }

  function xmlParserError(doc) {
    if (!doc) return true;
    var rootEl = doc.documentElement;
    if (!rootEl) return true;
    if (ln(rootEl).toLowerCase() === 'parsererror') return true;
    var all = doc.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) {
      if (ln(all[i]).toLowerCase() === 'parsererror') return true;
    }
    return false;
  }

  function parseXml(raw, label) {
    if (typeof DOMParser !== 'function') throw new Error('Браузер не поддерживает разбор XML (DOMParser)');
    var doc;
    try {
      doc = new DOMParser().parseFromString(decodeXmlBytes(raw), 'application/xml');
    } catch (e) {
      throw new Error('Повреждённый XML ' + label + ' в XLSX');
    }
    if (xmlParserError(doc)) throw new Error('Повреждённый XML ' + label + ' в XLSX');
    return doc;
  }

  function collectText(node, out) {
    var kids = childrenByLocal(node);
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      var name = ln(k);
      if (name === 'rPh') continue;
      if (name === 't') out.push(k.textContent || '');
      else collectText(k, out);
    }
  }

  function parseSharedStrings(raw) {
    var doc = parseXml(raw, 'sharedStrings');
    var values = [];
    var kids = childrenByLocal(doc.documentElement);
    for (var i = 0; i < kids.length; i++) {
      if (ln(kids[i]) === 'si') {
        var out = [];
        collectText(kids[i], out);
        values.push(out.join(''));
      }
    }
    return values;
  }

  function normalizePosix(p) {
    var segs = [];
    var parts = String(p).split('/');
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part || part === '.') continue;
      if (part === '..') {
        if (segs.length) segs.pop();
        else segs.push('..');
      } else {
        segs.push(part);
      }
    }
    return segs.join('/');
  }

  function firstSheetPath(parts) {
    var wbRaw = parts.get('xl/workbook.xml');
    if (!wbRaw) throw new Error('В XLSX отсутствует xl/workbook.xml');
    var wbDoc = parseXml(wbRaw, 'книги');
    var sheets = allByLocal(wbDoc, 'sheet');
    var rid = null;
    if (sheets.length) {
      var el = sheets[0];
      for (var i = 0; i < el.attributes.length; i++) {
        var a = el.attributes[i];
        var an = String(a.localName || a.name || '').split(':').pop();
        if (an === 'id') { rid = a.value; break; }
      }
    }
    if (!rid) throw new Error('В книге XLSX не найден лист');
    var relsRaw = parts.get('xl/_rels/workbook.xml.rels');
    if (!relsRaw) throw new Error('В XLSX отсутствуют связи книги');
    var relsDoc = parseXml(relsRaw, 'связей');
    var rels = allByLocal(relsDoc, 'Relationship');
    var target = null;
    for (var j = 0; j < rels.length; j++) {
      if (rels[j].getAttribute('Id') === rid) {
        if ((rels[j].getAttribute('TargetMode') || '').toLowerCase() === 'external') {
          throw new Error('Внешние XML-ссылки в XLSX запрещены');
        }
        target = rels[j].getAttribute('Target') || '';
        break;
      }
    }
    if (!target) throw new Error('Не найден файл листа XLSX');
    target = target.replace(/\\/g, '/');
    var path;
    if (target.charAt(0) === '/') path = target.replace(/^\/+/, '');
    else if (target.indexOf('xl/') === 0) path = target;
    else path = 'xl/' + target;
    var norm = normalizePosix(path);
    if (norm === '..' || norm.indexOf('../') === 0 || norm.indexOf('xl/') !== 0) {
      throw new Error('Недопустимый путь к листу XLSX');
    }
    if (!parts.has(norm)) throw new Error('Файл листа XLSX не найден');
    return norm;
  }

  function cellValue(cell, sst) {
    var ctype = String(cell.getAttribute('t') || 'n').trim();
    if (ctype === 'inlineStr') {
      var out = [];
      var kids = childrenByLocal(cell);
      for (var i = 0; i < kids.length; i++) {
        if (ln(kids[i]) === 'is') collectText(kids[i], out);
      }
      return out.join('');
    }
    var raw = null;
    var cellKids = childrenByLocal(cell);
    for (var j = 0; j < cellKids.length; j++) {
      if (ln(cellKids[j]) === 'v') { raw = cellKids[j].textContent || ''; break; }
    }
    if (raw === null) return '';
    if (ctype === 's') {
      if (!/^\s*[+-]?\d+\s*$/.test(raw)) throw new Error('Повреждённая таблица sharedStrings в XLSX');
      var index = parseInt(raw, 10);
      if (index < 0 || index >= sst.length) throw new Error('Ссылка на строку sharedStrings вне диапазона');
      return sst[index];
    }
    if (ctype === 'e') throw new Error('Ячейка XLSX содержит ошибку вычисления');
    return raw;
  }

  function colIndex(ref) {
    var m = /^([A-Za-z]+)/.exec(String(ref || ''));
    if (!m) return null;
    var col = 0;
    var letters = m[1].toUpperCase();
    for (var i = 0; i < letters.length; i++) {
      col = col * 26 + (letters.charCodeAt(i) - 64);
    }
    return col;
  }

  function parseQty(raw, rowNo) {
    var text = String(raw).replace(/\u00a0/g, '').trim();
    if (!/^\d+(?:\.0+)?$/.test(text)) {
      throw new Error('Количество в строке ' + rowNo + ' должно быть целым числом от 1 до ' + MAX_QTY);
    }
    var qty = parseInt(text.split('.')[0], 10);
    if (!(qty > 0 && qty <= MAX_QTY)) {
      throw new Error('Количество в строке ' + rowNo + ' должно быть в диапазоне от 1 до ' + MAX_QTY);
    }
    return qty;
  }

  async function parse(file) {
    var bytes;
    try {
      if (file && typeof file.size === 'number' && file.size > MAX_BYTES) {
        throw new Error('Файл больше 1 МБ');
      }
      if (file && typeof file.arrayBuffer === 'function') {
        bytes = new Uint8Array(await file.arrayBuffer());
      } else if (file instanceof ArrayBuffer) {
        bytes = new Uint8Array(file);
      } else if (ArrayBuffer.isView(file)) {
        bytes = new Uint8Array(file.buffer, file.byteOffset, file.byteLength);
      } else {
        throw new Error('Ожидается файл XLSX');
      }
    } catch (e) {
      if (e && (e.message === 'Файл больше 1 МБ' || e.message === 'Ожидается файл XLSX')) throw e;
      throw new Error('Не удалось прочитать файл XLSX');
    }
    if (!bytes || bytes.length === 0) throw new Error('Файл пуст');
    if (bytes.length > MAX_BYTES) throw new Error('Файл больше 1 МБ');
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      throw new Error('Файл не является XLSX (ожидается ZIP-контейнер)');
    }

    var parts = await loadParts(bytes);
    var sst = [];
    if (parts.has('xl/sharedStrings.xml')) {
      sst = parseSharedStrings(parts.get('xl/sharedStrings.xml'));
    }
    var sheetPath = firstSheetPath(parts);
    var sheetDoc = parseXml(parts.get(sheetPath), 'листа');
    if (allByLocal(sheetDoc, 'f').length) throw new Error('Формулы в XLSX запрещены');
    var sheetData = firstByLocal(sheetDoc, 'sheetData');
    if (!sheetData) throw new Error('В XLSX не найден лист с данными');

    var headerSeen = false;
    var result = [];
    var rowEls = childrenByLocal(sheetData, 'row');
    for (var r = 0; r < rowEls.length; r++) {
      var rowEl = rowEls[r];
      var rAttr = String(rowEl.getAttribute('r') || '').trim();
      var rowLabel = /^\d+$/.test(rAttr) ? parseInt(rAttr, 10) : result.length + 2;
      var cells = {};
      var seq = 0;
      var cellEls = childrenByLocal(rowEl, 'c');
      for (var c = 0; c < cellEls.length; c++) {
        var cell = cellEls[c];
        var col = colIndex(cell.getAttribute('r') || '');
        if (col === null) { seq += 1; col = seq; } else { seq = col; }
        if (col > 2) continue;
        cells[col] = cellValue(cell, sst);
      }
      var a = String(cells[1] === undefined ? '' : cells[1]).trim();
      var b = String(cells[2] === undefined ? '' : cells[2]).trim();
      if (!a && !b) continue;
      if (!headerSeen) {
        var ha = a.replace(/\s+/g, ' ').trim().toLowerCase();
        var hb = b.replace(/\s+/g, ' ').trim().toLowerCase();
        if (ha !== 'артикул' || hb !== 'количество') {
          throw new Error('Неверные заголовки XLSX: в первых двух колонках ожидаются «Артикул» и «Количество»');
        }
        headerSeen = true;
        continue;
      }
      if (result.length >= MAX_ROWS) throw new Error('Слишком много строк в файле: максимум ' + MAX_ROWS);
      if (!a) throw new Error('Пустой артикул в строке ' + rowLabel);
      if (a.length > 128) throw new Error('Слишком длинный артикул в строке ' + rowLabel);
      if (!b) throw new Error('Не указано количество в строке ' + rowLabel);
      result.push({ sku: a, qty: parseQty(b, rowLabel) });
    }
    if (!headerSeen) throw new Error('В XLSX не найдена строка заголовков «Артикул» и «Количество»');
    return result;
  }

  function normalizeState(state) {
    var st = (state && typeof state === 'object') ? state : {};
    var catalog = Array.isArray(st.catalog) ? st.catalog : [];
    var cmap = new Map();
    for (var i = 0; i < catalog.length; i++) {
      var item = catalog[i];
      if (!item || typeof item !== 'object') continue;
      var key = String(item.sku === null || item.sku === undefined ? '' : item.sku).trim();
      if (key) cmap.set(key, item);
    }
    var rawLines = Array.isArray(st.lines) ? st.lines : [];
    var rows = [];
    var computed = 0;
    for (var j = 0; j < rawLines.length; j++) {
      var line = rawLines[j];
      if (!line || typeof line !== 'object') continue;
      var sku = String(line.sku === null || line.sku === undefined ? '' : line.sku).trim();
      var qty = line.qty;
      if (typeof qty !== 'number' || !Number.isFinite(qty) || Math.floor(qty) !== qty || qty <= 0) continue;
      var it = cmap.get(sku) || {};
      var rawName = it.name;
      var name = clean((rawName === null || rawName === undefined || rawName === '') ? sku : rawName, 200);
      var unit = clean(it.unit === null || it.unit === undefined ? '' : it.unit, 24);
      var price = it.price;
      if (typeof price !== 'number' || !Number.isFinite(price)) price = 0;
      price = Math.round(price);
      var amount = price * qty;
      computed += amount;
      rows.push({ sku: clean(sku, 64), name: name, unit: unit, qty: qty, price: price, amount: amount });
    }
    var total = st.total;
    if (typeof total !== 'number' || !Number.isFinite(total)) total = computed;
    total = Math.round(total);
    var companyRaw = st.company ? String(st.company) : '—';
    var company = clean(companyRaw, 160).trim() || '—';
    var numberRaw = st.number ? String(st.number) : '';
    var number = clean(numberRaw, 60).trim() || 'б/н';
    return { rows: rows, total: total, company: company, number: number, date: todayRu() };
  }

  // --- макет страницы A4 в CSS-пикселях (794 x 1123), рендер с масштабом K ---
  var PAGE_W = 794;
  var PAGE_H = 1123;
  var K = 2;
  var MX = 49.2;
  var MT = 60.5;
  var CONTENT_W = PAGE_W - 2 * MX;
  var INNER = 22;
  var TABLE_X = MX + INNER;
  var TABLE_W = CONTENT_W - 2 * INNER;
  var CONTENT_BOTTOM = 1058;
  var FOOTER_LINE_Y = 1077;
  var FOOTER_TEXT_Y = 1091;
  var BAND_H = 88;
  var META_H = 58;
  var TABLE_TOP_P1 = MT + BAND_H + META_H + 18;
  var TABLE_TOP_CONT = MT;
  var HEADER_H = 26;
  var SUMMARY_GAP = 22;
  var SUMMARY_BOX_H = 78;
  var FOOT_GAP = 14;
  var FOOT_H = 19;
  var SUMMARY_BLOCK_H = SUMMARY_GAP + SUMMARY_BOX_H + FOOT_GAP + FOOT_H;
  var COL_FRACTIONS = [0.05, 0.16, 0.42, 0.11, 0.12, 0.14];
  var HEADERS = ['№', 'АРТИКУЛ', 'НАЗВАНИЕ', 'КОЛ-ВО', 'ЦЕНА', 'СУММА'];
  var NAME_PAD_X = 6;
  var ROW_PAD_Y = 5;
  var ROW_LINE_H = 12.5;

  function colBounds() {
    var xs = [0];
    for (var i = 0; i < COL_FRACTIONS.length; i++) {
      xs.push(xs[xs.length - 1] + TABLE_W * COL_FRACTIONS[i]);
    }
    return xs;
  }

  function setFont(ctx, weight, size, family) {
    ctx.font = weight + ' ' + size + 'px ' + (family || FONT);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function trackedWidth(ctx, text, tracking) {
    var chars = Array.from(String(text));
    var w = 0;
    for (var i = 0; i < chars.length; i++) w += ctx.measureText(chars[i]).width + tracking;
    return Math.max(0, w - tracking);
  }

  function drawTracked(ctx, text, x, baseline, tracking, align) {
    var chars = Array.from(String(text));
    var w = trackedWidth(ctx, text, tracking);
    var cx = align === 'right' ? x - w : (align === 'center' ? x - w / 2 : x);
    var prev = ctx.textAlign;
    ctx.textAlign = 'left';
    for (var i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cx, baseline);
      cx += ctx.measureText(chars[i]).width + tracking;
    }
    ctx.textAlign = prev;
    return w;
  }

  function fitText(ctx, text, maxWidth, fontFn, baseSize, minSize) {
    var s = String(text === null || text === undefined ? '' : text);
    var width = Math.max(0, maxWidth);
    var size = baseSize;
    ctx.font = fontFn(size);
    if (ctx.measureText(s).width <= width) return { text: s, size: size };
    while (size > minSize + 0.001) {
      size = Math.max(minSize, size - 0.5);
      ctx.font = fontFn(size);
      if (ctx.measureText(s).width <= width) return { text: s, size: size };
    }
    var t = s;
    while (t.length > 1 && ctx.measureText(t + '…').width > width) t = t.slice(0, -1);
    return { text: t.replace(/\s+$/, '') + '…', size: size };
  }

  function wrapText(ctx, text, maxWidth, maxLines) {
    var src = String(text === null || text === undefined ? '' : text).replace(/\s+/g, ' ').trim();
    if (!src) return [''];
    var lines = [];
    var line = '';
    var tokens = src.split(' ');
    var truncated = false;
    for (var ti = 0; ti < tokens.length; ti++) {
      var word = tokens[ti];
      while (word) {
        var candidate = line ? line + ' ' + word : word;
        if (ctx.measureText(candidate).width <= maxWidth) { line = candidate; break; }
        if (line) {
          lines.push(line);
          line = '';
          if (lines.length >= maxLines) { truncated = true; break; }
          continue;
        }
        var lo = 1, hi = word.length, best = 1;
        while (lo <= hi) {
          var mid = (lo + hi) >> 1;
          if (ctx.measureText(word.slice(0, mid)).width <= maxWidth) { best = mid; lo = mid + 1; }
          else hi = mid - 1;
        }
        lines.push(word.slice(0, best));
        word = word.slice(best);
        if (lines.length >= maxLines) { truncated = true; break; }
      }
      if (truncated) break;
    }
    if (line) {
      if (lines.length >= maxLines) truncated = true;
      else lines.push(line);
    }
    if (!lines.length) lines.push('');
    if (truncated) {
      var last = lines[lines.length - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
      lines[lines.length - 1] = last.replace(/\s+$/, '') + '…';
    }
    return lines;
  }

  function buildRows(ctx, norm) {
    var bounds = colBounds();
    var nameColW = bounds[3] - bounds[2];
    var rows = [];
    setFont(ctx, '400', 9.3, FONT);
    for (var i = 0; i < norm.rows.length; i++) {
      var r = norm.rows[i];
      var lines = wrapText(ctx, r.name, nameColW - 2 * NAME_PAD_X, 4);
      var h = Math.max(22.5, ROW_PAD_Y * 2 + lines.length * ROW_LINE_H);
      rows.push({
        idx: i + 1, sku: r.sku, lines: lines, unit: r.unit,
        qty: r.qty, price: r.price, amount: r.amount, h: h
      });
    }
    return rows;
  }

  function paginate(rows) {
    var pages = [];
    var bottom = CONTENT_BOTTOM - 1;
    if (!rows.length) {
      var only = {
        cont: false, headerTop: TABLE_TOP_P1, rowsTop: TABLE_TOP_P1 + HEADER_H,
        rows: [], emptyRow: true, rowsBottom: TABLE_TOP_P1 + HEADER_H + 26
      };
      only.summary = true;
      only.summaryY = only.rowsBottom + SUMMARY_GAP;
      pages.push(only);
      return pages;
    }
    var page = {
      cont: false, headerTop: TABLE_TOP_P1, rowsTop: TABLE_TOP_P1 + HEADER_H,
      rows: [], emptyRow: false
    };
    var y = page.rowsTop;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (y + row.h > bottom) {
        page.rowsBottom = y;
        pages.push(page);
        page = {
          cont: true, headerTop: TABLE_TOP_CONT, rowsTop: TABLE_TOP_CONT + HEADER_H,
          rows: [], emptyRow: false
        };
        y = page.rowsTop;
      }
      page.rows.push(row);
      y += row.h;
    }
    page.rowsBottom = y;
    if (y + SUMMARY_BLOCK_H > bottom) {
      pages.push(page);
      var extra = {
        cont: true, headerTop: TABLE_TOP_CONT, rowsTop: TABLE_TOP_CONT + HEADER_H,
        rows: [], emptyRow: false, rowsBottom: MT, summaryOnly: true
      };
      extra.summary = true;
      extra.summaryY = MT + 2;
      pages.push(extra);
    } else {
      page.summary = true;
      page.summaryY = y + SUMMARY_GAP;
      pages.push(page);
    }
    return pages;
  }

  function drawBand(ctx, norm) {
    var x = MX, y = MT, w = CONTENT_W, h = BAND_H;
    ctx.fillStyle = PINE;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = LIME;
    ctx.fillRect(x, y + h - 4, w, 4);
    var bottom = y + h - 4 - 16;

    var markX = x + INNER + 2;
    var barW = 5, gap = 3, hs = [28, 20, 13], slant = 4;
    ctx.fillStyle = LIME;
    for (var i = 0; i < 3; i++) {
      var bx = markX + i * (barW + gap);
      var top = bottom - hs[i];
      ctx.beginPath();
      ctx.moveTo(bx + slant, top);
      ctx.lineTo(bx + slant + barW, top);
      ctx.lineTo(bx + barW, bottom);
      ctx.lineTo(bx, bottom);
      ctx.closePath();
      ctx.fill();
    }
    var logoX = markX + 3 * (barW + gap) + 8;
    ctx.fillStyle = '#ffffff';
    setFont(ctx, '700', 23, FONT);
    ctx.fillText('Поток', logoX, bottom - 11);
    ctx.fillStyle = TAG;
    setFont(ctx, '400', 8, FONT);
    drawTracked(ctx, 'ЗАКУПКИ \u00b7 B2B \u00b7 ДЕМО', logoX + 0.5, bottom, 8 * 0.16, 'left');

    var right = x + w - INNER;
    ctx.fillStyle = LIME;
    setFont(ctx, '400', 8, FONT);
    drawTracked(ctx, 'СЧЁТ НА ОПЛАТУ', right, bottom - 36, 8 * 0.18, 'right');
    ctx.fillStyle = '#ffffff';
    var numFit = fitText(ctx, '№ ' + norm.number, 380, function (s) { return '700 ' + s + 'px ' + FONT; }, 21, 11);
    ctx.font = '700 ' + numFit.size + 'px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(numFit.text, right, bottom - 14);
    ctx.fillStyle = DOC_DATE;
    setFont(ctx, '400', 9.5, FONT);
    ctx.fillText('от ' + norm.date, right, bottom - 1);
    ctx.textAlign = 'left';
  }

  function drawMeta(ctx, norm) {
    var top = MT + BAND_H;
    var buyerX = MX + INNER;
    var supplierX = MX + CONTENT_W * 0.40;
    var right = MX + CONTENT_W - INNER;

    var pillText = 'ДЕМО \u00b7 НЕ ДЛЯ ОПЛАТЫ';
    setFont(ctx, '700', 8, FONT);
    var pillTrack = 8 * 0.12;
    var pillW = trackedWidth(ctx, pillText, pillTrack) + 18;
    var pillH = 22;
    var pillX = right - pillW;
    var pillY = top + 23;
    ctx.fillStyle = LIME;
    roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = PINE_DARK;
    drawTracked(ctx, pillText, pillX + 9, pillY + pillH / 2 + 2.7, pillTrack, 'left');

    var labelBase = top + 25;
    var valueBase = top + 45;
    ctx.fillStyle = MUTED;
    setFont(ctx, '400', 7.5, FONT);
    drawTracked(ctx, 'ПОКУПАТЕЛЬ', buyerX, labelBase, 7.5 * 0.14, 'left');
    drawTracked(ctx, 'ПОСТАВЩИК', supplierX, labelBase, 7.5 * 0.14, 'left');

    ctx.fillStyle = INK;
    var maxBuyerW = supplierX - buyerX - 16;
    var buyerFit = fitText(ctx, norm.company, maxBuyerW, function (s) { return '600 ' + s + 'px ' + FONT; }, 12.5, 9);
    ctx.font = '600 ' + buyerFit.size + 'px ' + FONT;
    ctx.fillText(buyerFit.text, buyerX, valueBase);

    var maxSupW = pillX - supplierX - 14;
    var supFit = fitText(ctx, SUPPLIER, maxSupW, function (s) { return '600 ' + s + 'px ' + FONT; }, 12.5, 9);
    ctx.font = '600 ' + supFit.size + 'px ' + FONT;
    ctx.fillText(supFit.text, supplierX, valueBase);

    ctx.fillStyle = LINE2;
    ctx.fillRect(MX, top + META_H, CONTENT_W, 1);
  }

  function drawTableHeader(ctx, top) {
    var bounds = colBounds();
    ctx.fillStyle = PINE;
    ctx.fillRect(TABLE_X, top, TABLE_W, HEADER_H);
    ctx.fillStyle = '#ffffff';
    setFont(ctx, '600', 7.5, FONT);
    var track = 7.5 * 0.1;
    var base = top + HEADER_H / 2 + 2.6;
    for (var i = 0; i < HEADERS.length; i++) {
      var x0 = TABLE_X + bounds[i];
      var x1 = TABLE_X + bounds[i + 1];
      if (i === 3) drawTracked(ctx, HEADERS[i], (x0 + x1) / 2, base, track, 'center');
      else if (i === 4 || i === 5) drawTracked(ctx, HEADERS[i], x1 - 6, base, track, 'right');
      else drawTracked(ctx, HEADERS[i], x0 + 6, base, track, 'left');
    }
  }

  function drawMoneyCell(ctx, text, x0, x1, base) {
    ctx.fillStyle = INK;
    var fit = fitText(ctx, text, (x1 - x0) - 12, function (s) { return '400 ' + s + 'px ' + FONT; }, 9.3, 7);
    ctx.font = '400 ' + fit.size + 'px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(fit.text, x1 - 6, base);
    ctx.textAlign = 'left';
  }

  function drawQtyCell(ctx, row, x0, x1, base) {
    var avail = (x1 - x0) - 8;
    var numStr = String(row.qty);
    setFont(ctx, '400', 9.3, FONT);
    var numW = ctx.measureText(numStr).width;
    var unitStr = row.unit ? String(row.unit) : '';
    var unitSize = 8;
    var spaceW = unitStr ? 3 : 0;
    setFont(ctx, '400', unitSize, FONT);
    var unitW = unitStr ? ctx.measureText(unitStr).width : 0;
    if (unitStr && numW + spaceW + unitW > avail) {
      var unitFit = fitText(ctx, unitStr, Math.max(6, avail - numW - spaceW - 1), function (s) { return '400 ' + s + 'px ' + FONT; }, 8, 6);
      unitStr = unitFit.text;
      setFont(ctx, '400', 8, FONT);
      unitW = ctx.measureText(unitStr).width;
    }
    var totalW = numW + (unitStr ? spaceW + unitW : 0);
    var cx = x0 + Math.max(4, ((x1 - x0) - totalW) / 2);
    ctx.fillStyle = INK;
    setFont(ctx, '400', 9.3, FONT);
    ctx.fillText(numStr, cx, base);
    if (unitStr) {
      ctx.fillStyle = SOFT;
      setFont(ctx, '400', 8, FONT);
      ctx.fillText(unitStr, cx + numW + spaceW, base);
    }
  }

  function drawRows(ctx, page) {
    var bounds = colBounds();
    var cols = [];
    for (var b = 0; b < bounds.length; b++) cols.push(TABLE_X + bounds[b]);
    var y = page.rowsTop;
    if (page.emptyRow) {
      ctx.fillStyle = INK;
      setFont(ctx, '400', 9.3, FONT);
      ctx.textAlign = 'center';
      ctx.fillText('Позиции не указаны', TABLE_X + TABLE_W / 2, y + 16);
      ctx.textAlign = 'left';
      return;
    }
    for (var r = 0; r < page.rows.length; r++) {
      var row = page.rows[r];
      var h = row.h;
      if (row.idx % 2 === 0) {
        ctx.fillStyle = ZEBRA;
        ctx.fillRect(TABLE_X, y, TABLE_W, h);
      }
      ctx.fillStyle = LINE;
      ctx.fillRect(TABLE_X, y + h - 1, TABLE_W, 1);
      var base = y + ROW_PAD_Y + 9.4;

      ctx.fillStyle = IDX;
      setFont(ctx, '400', 9.3, FONT);
      ctx.fillText(String(row.idx), cols[0] + 6, base);

      ctx.fillStyle = PINE;
      var skuFit = fitText(ctx, row.sku, (cols[2] - cols[1]) - 12, function (s) { return '600 ' + s + 'px ' + MONO; }, 8.6, 6.5);
      ctx.font = '600 ' + skuFit.size + 'px ' + MONO;
      ctx.fillText(skuFit.text, cols[1] + 6, base + 0.2);

      ctx.fillStyle = INK;
      setFont(ctx, '400', 9.3, FONT);
      for (var li = 0; li < row.lines.length; li++) {
        ctx.fillText(row.lines[li], cols[2] + NAME_PAD_X, base + li * ROW_LINE_H);
      }

      drawQtyCell(ctx, row, cols[3], cols[4], base);
      drawMoneyCell(ctx, money(row.price), cols[4], cols[5], base);
      drawMoneyCell(ctx, money(row.amount), cols[5], cols[6], base);
      y += h;
    }
  }

  function drawSummary(ctx, top, norm) {
    var right = TABLE_X + TABLE_W;
    var boxW = 235, boxH = SUMMARY_BOX_H;
    var boxX = right - boxW, boxY = top;
    var noteX = TABLE_X;
    var textX = noteX + 12;
    var noteMax = (boxX - noteX) - 24;

    ctx.fillStyle = LIME;
    ctx.fillRect(noteX, top + 2, 3, 46);

    var stampText = 'ДЕМО \u00b7 НЕ ДЛЯ ОПЛАТЫ';
    setFont(ctx, '700', 8, FONT);
    var stampTrack = 8 * 0.14;
    var stampW = trackedWidth(ctx, stampText, stampTrack) + 14;
    var stampH = 18;
    ctx.strokeStyle = PINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(textX + 0.5, top + 2.5, stampW, stampH);
    ctx.fillStyle = PINE;
    drawTracked(ctx, stampText, textX + 7, top + 14.2, stampTrack, 'left');

    ctx.fillStyle = MUTED;
    setFont(ctx, '400', 8.5, FONT);
    var note = 'Документ сформирован демонстрационным сервисом «Поток». Не является офертой и не подлежит оплате.';
    var lines = wrapText(ctx, note, Math.min(330, noteMax), 2);
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], textX, top + 34 + i * 11.5);
    }

    ctx.fillStyle = PINE;
    roundRectPath(ctx, boxX, boxY, boxW, boxH, 3);
    ctx.fill();
    var padX = 14;
    var innerL = boxX + padX;
    var innerR = boxX + boxW - padX;
    setFont(ctx, '400', 8.5, FONT);
    ctx.fillStyle = TOTAL_LINE;
    ctx.fillText('Позиций', innerL, boxY + 19.5);
    ctx.textAlign = 'right';
    ctx.fillText(String(norm.rows.length), innerR, boxY + 19.5);
    ctx.textAlign = 'left';
    ctx.fillText('Поставщик', innerL, boxY + 31.5);
    ctx.textAlign = 'right';
    var supFit = fitText(ctx, SUPPLIER, (innerR - innerL) - 60, function (s) { return '400 ' + s + 'px ' + FONT; }, 8.5, 7);
    ctx.font = '400 ' + supFit.size + 'px ' + FONT;
    ctx.fillText(supFit.text, innerR, boxY + 31.5);
    ctx.textAlign = 'left';

    ctx.fillStyle = TOTAL_SEP;
    ctx.fillRect(innerL, boxY + 40, innerR - innerL, 1);

    ctx.fillStyle = LIME;
    setFont(ctx, '400', 8, FONT);
    drawTracked(ctx, 'ИТОГО', innerL, boxY + 60, 8 * 0.14, 'left');
    var totalFit = fitText(ctx, money(norm.total), (innerR - innerL) - 46, function (s) { return '700 ' + s + 'px ' + FONT; }, 19, 11);
    ctx.font = '700 ' + totalFit.size + 'px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(totalFit.text, innerR, boxY + 61);
    ctx.textAlign = 'left';

    var footY = boxY + boxH + FOOT_GAP;
    ctx.fillStyle = LINE2;
    ctx.fillRect(TABLE_X, footY, TABLE_W, 1);
    ctx.fillStyle = SOFT;
    setFont(ctx, '400', 8, FONT);
    ctx.fillText('Поток · демонстрационный закупочный сервис', TABLE_X, footY + 16);
    ctx.textAlign = 'right';
    ctx.fillText('Документ сформирован автоматически', TABLE_X + TABLE_W, footY + 16);
    ctx.textAlign = 'left';
  }

  function drawFooter(ctx, pageNo, totalPages) {
    ctx.fillStyle = FOOTER_LINE;
    ctx.fillRect(MX, FOOTER_LINE_Y, CONTENT_W, 1);
    ctx.fillStyle = FOOTER;
    setFont(ctx, '400', 8, FONT);
    drawTracked(ctx, 'Поток · Демо-документ, не для оплаты', MX, FOOTER_TEXT_Y, 8 * 0.04, 'left');
    ctx.textAlign = 'right';
    ctx.fillText('Страница ' + pageNo + ' из ' + totalPages, MX + CONTENT_W, FOOTER_TEXT_Y);
    ctx.textAlign = 'left';
  }

  function drawPage(ctx, page, totalPages, pageIndex, norm) {
    ctx.save();
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'miter';
    if (pageIndex === 0) {
      drawBand(ctx, norm);
      drawMeta(ctx, norm);
    }
    if (!page.summaryOnly) {
      drawTableHeader(ctx, page.headerTop);
      drawRows(ctx, page);
    }
    if (page.summary) drawSummary(ctx, page.summaryY, norm);
    drawFooter(ctx, pageIndex + 1, totalPages);
    ctx.restore();
  }

  function buildPdf(images, meta) {
    var chunks = [];
    var length = 0;
    function pushBytes(b) { chunks.push(b); length += b.length; }
    function pushStr(s) { pushBytes(new TextEncoder().encode(s)); }
    var nPages = images.length;
    var maxObj = 3 + nPages * 3;
    var offsets = new Array(maxObj + 1).fill(0);
    function begin(num) { offsets[num] = length; pushStr(num + ' 0 obj\n'); }
    function end() { pushStr('\nendobj\n'); }

    pushStr('%PDF-1.4\n');
    begin(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>');
    end();

    var kids = [];
    for (var i = 0; i < nPages; i++) kids.push((4 + i * 3) + ' 0 R');
    begin(2);
    pushStr('<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + nPages + ' >>');
    end();

    var now = new Date();
    function pad2(n) { return String(n).padStart(2, '0'); }
    var stamp = now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) +
      pad2(now.getHours()) + pad2(now.getMinutes()) + pad2(now.getSeconds());
    begin(3);
    pushStr('<< /Title ' + utf16Hex(meta.title) + ' /Producer (Potok Docs) /Creator (Potok Docs) /CreationDate (D:' + stamp + ') >>');
    end();

    for (var p = 0; p < nPages; p++) {
      var pageNum = 4 + p * 3;
      var contentNum = pageNum + 1;
      var imgNum = pageNum + 2;
      var img = images[p];
      begin(pageNum);
      pushStr('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ' + imgNum + ' 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ' + contentNum + ' 0 R >>');
      end();

      var contentBytes = new TextEncoder().encode('q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n');
      begin(contentNum);
      pushStr('<< /Length ' + contentBytes.length + ' >>\nstream\n');
      pushBytes(contentBytes);
      pushStr('endstream');
      end();

      begin(imgNum);
      pushStr('<< /Type /XObject /Subtype /Image /Width ' + img.w + ' /Height ' + img.h +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + img.bytes.length + ' >>\nstream\n');
      pushBytes(img.bytes);
      pushStr('\nendstream');
      end();
    }

    var xrefPos = length;
    var xref = 'xref\n0 ' + (maxObj + 1) + '\n0000000000 65535 f \n';
    for (var o = 1; o <= maxObj; o++) {
      xref += String(offsets[o]).padStart(10, '0') + ' 00000 n \n';
    }
    xref += 'trailer\n<< /Size ' + (maxObj + 1) + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n';
    pushStr(xref);

    var out = new Uint8Array(length);
    var off = 0;
    for (var c = 0; c < chunks.length; c++) {
      out.set(chunks[c], off);
      off += chunks[c].length;
    }
    return out;
  }

  async function invoice(state) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      throw new Error('Canvas недоступен: не удалось собрать PDF-счёт');
    }
    var norm = normalizeState(state);
    var probe = document.createElement('canvas');
    var probeCtx = null;
    try { probeCtx = probe.getContext('2d'); } catch (e) { probeCtx = null; }
    if (!probeCtx) throw new Error('Canvas недоступен: не удалось собрать PDF-счёт');

    var rows = buildRows(probeCtx, norm);
    var pages = paginate(rows);
    var cw = Math.round(PAGE_W * K);
    var ch = Math.round(PAGE_H * K);
    var jpegs = [];
    for (var i = 0; i < pages.length; i++) {
      var canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      var ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas недоступен: не удалось собрать PDF-счёт');
      drawPage(ctx, pages[i], pages.length, i, norm);
      var dataUrl = null;
      try { dataUrl = canvas.toDataURL('image/jpeg', 0.9); } catch (e) { dataUrl = null; }
      var comma = dataUrl ? dataUrl.indexOf(',') : -1;
      if (comma < 0) throw new Error('Не удалось сформировать страницу PDF-счёта');
      var bytes;
      try { bytes = base64ToBytes(dataUrl.slice(comma + 1)); } catch (e2) {
        throw new Error('Не удалось сформировать страницу PDF-счёта');
      }
      if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
        throw new Error('Не удалось сформировать страницу PDF-счёта');
      }
      jpegs.push({ bytes: bytes, w: cw, h: ch });
      canvas.width = 0;
      canvas.height = 0;
    }
    var pdf = buildPdf(jpegs, { title: 'Счёт № ' + norm.number + ' от ' + norm.date });
    return new Blob([pdf], { type: 'application/pdf' });
  }

  var api = { parse: parse, invoice: invoice };
  if (typeof window !== 'undefined') window.PotokDocs = api;
  if (root && typeof root === 'object') {
    try { root.PotokDocs = api; } catch (e3) {}
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
