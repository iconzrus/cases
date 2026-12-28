/* ЛИСТ — расчёт партии табличек: раскрой, стоимость, смета A4 (canvas) и PDF. */
(function () {
  'use strict';

  var SHEET_W = 3000, SHEET_H = 1500, MARGIN = 10, GAP = 5, SETUP = 1200;
  var FIELD_W = SHEET_W - 2 * MARGIN; /* 2980 мм */
  var FIELD_H = SHEET_H - 2 * MARGIN; /* 1480 мм */
  var MIN_SIZE = 50, MAX_SIZE = 2980, MIN_QTY = 1, MAX_QTY = 10000;
  var MATERIALS = {
    composite: { name: 'Композит 3 мм', sheetRate: 4800, cutRate: 46 },
    pvc: { name: 'ПВХ 5 мм', sheetRate: 3200, cutRate: 32 },
    acrylic: { name: 'Акрил 3 мм', sheetRate: 6200, cutRate: 54 }
  };

  function fail(message) { throw new Error(message); }

  /* Регулярная сетка: деталь w поперёк листа, h вдоль листа. */
  function grid(w, h) {
    var cols = Math.floor((FIELD_W + GAP) / (w + GAP));
    var rows = Math.floor((FIELD_H + GAP) / (h + GAP));
    return { cols: cols, rows: rows, capacity: cols * rows };
  }

  /* Деление неотрицательных целых с округлением половины вверх (BigInt, без float). */
  function divHalfUp(num, den) {
    return (num * 2n + den) / (den * 2n);
  }

  function rubFromKopeks(k) { return Number(k) / 100; }

  function calc(input) {
    if (!input || typeof input !== 'object') fail('Передайте параметры расчёта: ширина, высота, тираж, материал.');
    var w = input.w, h = input.h, qty = input.qty, material = input.material;
    var rotate = input.rotate === undefined ? true : input.rotate;

    if (typeof w !== 'number' || !Number.isInteger(w) || w < MIN_SIZE || w > MAX_SIZE) {
      fail('Ширина должна быть целым числом от 50 до 2980 мм.');
    }
    if (typeof h !== 'number' || !Number.isInteger(h) || h < MIN_SIZE || h > MAX_SIZE) {
      fail('Высота должна быть целым числом от 50 до 2980 мм.');
    }
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < MIN_QTY || qty > MAX_QTY) {
      fail('Тираж должен быть целым числом от 1 до 10000 шт.');
    }
    if (typeof material !== 'string' || !Object.prototype.hasOwnProperty.call(MATERIALS, material)) {
      fail('Материал должен быть одним из: composite, pvc, acrylic.');
    }
    if (typeof rotate !== 'boolean') {
      fail('Поворот указывается значением true (разрешён) или false (запрещён).');
    }

    var normal = grid(w, h);
    var turned = grid(h, w);
    var fitNormal = normal.capacity > 0;
    var fitTurned = turned.capacity > 0;
    if (!fitNormal && !(rotate && fitTurned)) {
      fail('Деталь ' + w + ' × ' + h + ' мм не помещается на лист 3000 × 1500 мм с полем 10 мм.' +
        (!rotate && fitTurned ? ' Разрешите поворот.' : ''));
    }

    var rotated = rotate && turned.capacity > normal.capacity;
    var chosen = rotated ? turned : normal;
    var rate = MATERIALS[material];
    var q = BigInt(qty);

    var sheets = Math.floor((qty + chosen.capacity - 1) / chosen.capacity);
    var perimeterMm = 2 * (w + h); /* рез по полному периметру каждой детали */
    var cutKopeks = divHalfUp(BigInt(perimeterMm) * q * BigInt(rate.cutRate), 10n);
    var sheetKopeks = BigInt(sheets) * BigInt(rate.sheetRate) * 100n;
    var setupKopeks = BigInt(SETUP) * 100n;
    var totalKopeks = sheetKopeks + cutKopeks + setupKopeks;
    var unit = rubFromKopeks(divHalfUp(totalKopeks, q));

    return {
      w: w,
      h: h,
      qty: qty,
      material: material,
      rotate: rotate,
      name: rate.name,
      sheetRate: rate.sheetRate,
      cutRate: rate.cutRate,
      normal: normal,
      turned: turned,
      rotated: rotated,
      cols: chosen.cols,
      rows: chosen.rows,
      capacity: chosen.capacity,
      sheets: sheets,
      meters: perimeterMm * qty / 1000,
      sheetCost: rubFromKopeks(sheetKopeks),
      cutCost: rubFromKopeks(cutKopeks),
      setup: SETUP,
      total: rubFromKopeks(totalKopeks),
      unit: unit
    };
  }

  /* ---------- Форматирование чисел для сметы ---------- */

  var NBSP = '\u00A0';

  function groupDigits(n) {
    var s = String(n), neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var out = '';
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) out += NBSP;
      out += s.charAt(i);
    }
    return (neg ? '-' : '') + out;
  }

  function fmtInt(n) { return groupDigits(Math.round(n)); }

  /* Копейки из значения в рублях (значения результата уже округлены до копеек). */
  function toKopeks(rub) { return Math.round(rub * 100); }

  function fmtRub(rub) {
    var k = toKopeks(rub), neg = k < 0;
    if (neg) k = -k;
    var whole = Math.floor(k / 100), frac = k % 100;
    var s = groupDigits(whole);
    if (frac !== 0) s += ',' + (frac < 10 ? '0' : '') + frac;
    return (neg ? '-' : '') + s + NBSP + '₽';
  }

  function fmtMeters(mm, qty) {
    /* метры = мм * шт / 1000, не более трёх знаков после запятой */
    var total = mm * qty;
    var whole = Math.floor(total / 1000), frac = total % 1000;
    if (frac === 0) return groupDigits(whole);
    var f = String(frac);
    while (f.length < 3) f = '0' + f;
    f = f.replace(/0+$/, '');
    return groupDigits(whole) + ',' + f;
  }

  function plural(n, forms) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }

  /* ---------- PDF: одна страница A4, встроенный JPEG (DCTDecode) ---------- */

  function pad10(n) {
    var s = String(n);
    while (s.length < 10) s = '0' + s;
    return s;
  }

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function asciiBytes(str) {
    var out = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 255;
    return out;
  }

  function buildPdf(jpegBytes, imgW, imgH) {
    var chunks = [], offset = 0;
    function push(u8) { chunks.push(u8); offset += u8.length; }
    function put(str) { push(asciiBytes(str)); }
    function startObj(n) { offs[n] = offset; put(n + ' 0 obj\n'); }
    function endObj() { put('\nendobj\n'); }

    var offs = [0, 0, 0, 0, 0, 0];
    put('%PDF-1.4\n');
    push(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

    startObj(1);
    put('<< /Type /Catalog /Pages 2 0 R >>');
    endObj();

    startObj(2);
    put('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    endObj();

    startObj(3);
    put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] ' +
      '/Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
    endObj();

    startObj(4);
    put('<< /Type /XObject /Subtype /Image /Width ' + imgW + ' /Height ' + imgH +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpegBytes.length + ' >>\nstream\n');
    push(jpegBytes);
    put('\nendstream');
    endObj();

    var content = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
    startObj(5);
    put('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
    endObj();

    var xrefPos = offset;
    var xref = 'xref\n0 6\n0000000000 65535 f \n';
    for (var i = 1; i <= 5; i++) xref += pad10(offs[i]) + ' 00000 n \n';
    xref += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n';
    put(xref);

    var out = new Uint8Array(offset), pos = 0;
    for (var c = 0; c < chunks.length; c++) {
      out.set(chunks[c], pos);
      pos += chunks[c].length;
    }
    return out;
  }

  function checkResult(result) {
    if (!result || typeof result !== 'object' || !result.normal || !result.turned ||
        typeof result.total !== 'number' || typeof result.capacity !== 'number' ||
        typeof result.cols !== 'number' || typeof result.rows !== 'number' ||
        typeof result.sheets !== 'number' || !result.name) {
      fail('Нет расчёта. Сначала вызовите Cut.calc с параметрами партии.');
    }
  }

  function download(result) {
    checkResult(result);
    var cv = canvas(result);
    var dataUrl = cv.toDataURL('image/jpeg', 0.94);
    var jpeg = b64ToBytes(dataUrl.slice(dataUrl.indexOf(',') + 1));
    var pdf = buildPdf(jpeg, cv.width, cv.height);
    var blob = new Blob([pdf], { type: 'application/pdf' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'LIST-smieta-' + result.w + 'x' + result.h + '-' + result.qty + '.pdf';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  /* ---------- Смета A4 на canvas (1654×2339, 200 dpi) ---------- */

  var W_A4 = 1654, H_A4 = 2339, PW = 210, PH = 297, K = W_A4 / PW;
  var C = {
    bg: '#f2f0eb', card: '#fffefb', ink: '#1c1f24', muted: '#6b707a',
    line: '#ddd8ce', softLine: '#eae5db', blue: '#1846ac', blueDeep: '#143a8c',
    partFill: '#dce6fb', blueSoft: '#e6ecfa', orange: '#e0641f',
    orangeSoft: '#fbf0e7', orangeLine: '#efc4a6', white: '#ffffff'
  };
  var FONT = '"Segoe UI", Arial, sans-serif';

  function setFont(ctx, weight, size) { ctx.font = weight + ' ' + size + 'px ' + FONT; }

  function rrectPath(ctx, x, y, w, h, r) {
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

  function card(ctx, x, y, w, h) {
    rrectPath(ctx, x, y, w, h, 2.2);
    ctx.fillStyle = C.card;
    ctx.fill();
    ctx.lineWidth = 0.3;
    ctx.strokeStyle = '#e2ddd3';
    ctx.stroke();
  }

  function text(ctx, str, x, y, weight, size, color, align) {
    setFont(ctx, weight, size);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(str, x, y);
    ctx.textAlign = 'left';
  }

  function trackedWidth(ctx, str, tracking) {
    var w = 0;
    for (var i = 0; i < str.length; i++) w += ctx.measureText(str.charAt(i)).width;
    return w + tracking * Math.max(0, str.length - 1);
  }

  function tracked(ctx, str, x, y, weight, size, color, tracking, align) {
    setFont(ctx, weight, size);
    var w = trackedWidth(ctx, str, tracking);
    var cx = align === 'right' ? x - w : (align === 'center' ? x - w / 2 : x);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    for (var i = 0; i < str.length; i++) {
      ctx.fillText(str.charAt(i), cx, y);
      cx += ctx.measureText(str.charAt(i)).width + tracking;
    }
  }

  /* Текст с подгонкой размера под ширину maxW. */
  function fitText(ctx, str, x, y, weight, size, minSize, maxW, color, align) {
    var s = size;
    setFont(ctx, weight, s);
    var w = ctx.measureText(str).width;
    if (w > maxW) { s = Math.max(minSize, s * maxW / w); setFont(ctx, weight, s); }
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(str, x, y);
    ctx.textAlign = 'left';
  }

  function wrapLines(ctx, str, maxW) {
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width <= maxW || !cur) cur = test;
      else { lines.push(cur); cur = words[i]; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function sectionTitle(ctx, str, x, y) {
    tracked(ctx, str, x, y, 700, 2.45, C.blue, 0.32, 'left');
  }

  function drawHeader(ctx, result) {
    rrectPath(ctx, 14, 11.4, 10.6, 10.6, 2.4);
    ctx.fillStyle = C.blue;
    ctx.fill();
    ctx.fillStyle = C.white;
    rrectPath(ctx, 16.5, 13.5, 4.7, 2.6, 0.35); ctx.fill();
    rrectPath(ctx, 16.5, 16.9, 4.7, 2.6, 0.35); ctx.fill();
    rrectPath(ctx, 22.0, 13.5, 1.5, 6.0, 0.35); ctx.fill();

    tracked(ctx, 'ЛИСТ', 28.6, 19.3, 800, 7.4, C.ink, 0.55, 'left');
    text(ctx, 'Расчёт партии табличек', 28.8, 24.6, 500, 2.75, C.muted, 'left');

    tracked(ctx, 'СМЕТА НА ПАРТИЮ', 196, 13.9, 700, 2.15, C.blue, 0.3, 'right');
    text(ctx, result.name + ' · ' + fmtInt(result.qty) + ' шт', 196, 19.6, 700, 3.2, C.ink, 'right');
    text(ctx, 'Тарифы условные, учебный пример', 196, 24.6, 500, 2.35, C.muted, 'right');

    ctx.strokeStyle = '#d3cec3';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.moveTo(14, 28.4);
    ctx.lineTo(196, 28.4);
    ctx.stroke();
  }

  function drawParams(ctx, result) {
    card(ctx, 14, 32, 182, 35);
    sectionTitle(ctx, 'ПАРАМЕТРЫ ЗАКАЗА', 21, 38.8);
    var colX = [21, 64.5, 108, 151.5], colW = 39.5;
    var items = [
      ['ДЕТАЛЬ', result.w + ' × ' + result.h + ' мм', 'ТИРАЖ', fmtInt(result.qty) + ' шт',
        'МАТЕРИАЛ', result.name, 'ЛИСТ', '3000 × 1500 мм'],
      ['ПОЛЕ', '10 мм с края', 'ЗАЗОР', '5 мм', 'ПОВОРОТ', result.rotate ? 'разрешён' : 'запрещён',
        'РАСКЛАДКА', (result.rotated ? 'с поворотом ' : 'без поворота ') + result.cols + ' × ' + result.rows]
    ];
    for (var r = 0; r < 2; r++) {
      var yLab = r === 0 ? 44.2 : 56.4, yVal = r === 0 ? 49.8 : 62.0;
      for (var c = 0; c < 4; c++) {
        tracked(ctx, items[r][c * 2], colX[c], yLab, 600, 2.05, C.muted, 0.18, 'left');
        fitText(ctx, items[r][c * 2 + 1], colX[c], yVal, 700, 3.85, 3.0, colW, C.ink, 'left');
      }
    }
  }

  function drawDimLine(ctx, x1, y1, x2, y2) {
    ctx.strokeStyle = C.blue;
    ctx.lineWidth = 0.24;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawLayout(ctx, result) {
    card(ctx, 14, 71, 182, 112);
    sectionTitle(ctx, 'РАСКЛАДКА ПЕРВОГО ЛИСТА', 21, 77.9);

    var last = result.qty - (result.sheets - 1) * result.capacity;
    var topNote = result.sheets === 1
      ? 'Один лист · ' + fmtInt(result.qty) + ' из ' + fmtInt(result.capacity) + ' мест'
      : 'Листов ' + fmtInt(result.sheets) + ' · на последнем ' + fmtInt(last) + ' шт';
    text(ctx, topNote, 189, 77.6, 600, 2.25, C.muted, 'right');

    var sx = 28, sy = 90.6, sw = 160, sh = 80;
    var s = sw / SHEET_W;
    var cellW = result.rotated ? result.h : result.w;
    var cellH = result.rotated ? result.w : result.h;
    var cw = cellW * s, ch = cellH * s, g = GAP * s;
    var ox = sx + MARGIN * s, oy = sy + MARGIN * s;
    var cols = result.cols, rows = result.rows;
    var shown = Math.min(result.capacity, result.qty);

    /* лист: фон-остаток со штриховкой */
    ctx.save();
    rrectPath(ctx, sx, sy, sw, sh, 1.0);
    ctx.clip();
    ctx.fillStyle = C.orangeSoft;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = C.orangeLine;
    ctx.lineWidth = 0.22;
    for (var d = -sh; d < sw + sh; d += 1.7) {
      ctx.beginPath();
      ctx.moveTo(sx + d, sy + sh);
      ctx.lineTo(sx + d + sh, sy);
      ctx.stroke();
    }
    /* детали */
    var canLabelNum = cw >= 11 && ch >= 7;
    var numSize = Math.min(2.7, cw * 0.32, ch * 0.24);
    var canLabelSize = cw >= 12.5 && ch >= 15;
    var sizeText = result.w + '×' + result.h;
    var sizeFont = Math.min(1.95, cw / (sizeText.length * 0.62) - 0.3);
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var idx = j * cols + i;
        if (idx >= shown) continue;
        var px = ox + i * (cw + g), py = oy + j * (ch + g);
        rrectPath(ctx, px, py, cw, ch, 0.3);
        ctx.fillStyle = C.partFill;
        ctx.fill();
        ctx.lineWidth = 0.26;
        ctx.strokeStyle = C.blue;
        ctx.stroke();
        if (canLabelNum) {
          var cx = px + cw / 2, cy = py + ch / 2;
          if (canLabelSize) {
            text(ctx, String(idx + 1), cx, cy - 0.9, 700, numSize, C.blueDeep, 'center');
            if (sizeFont >= 1.15) text(ctx, sizeText, cx, cy + 3.1, 600, sizeFont, '#3f5c9e', 'center');
          } else {
            text(ctx, String(idx + 1), cx, cy + numSize * 0.36, 700, numSize, C.blueDeep, 'center');
          }
        }
      }
    }
    ctx.restore();

    rrectPath(ctx, sx, sy, sw, sh, 1.0);
    ctx.lineWidth = 0.45;
    ctx.strokeStyle = '#2b2f36';
    ctx.stroke();

    /* размеры первой детали, если подписи читаемы */
    if (cw >= 20 && ch >= 11) {
      var dimY = sy - 3.4;
      var dx1 = ox, dx2 = ox + cw;
      drawDimLine(ctx, dx1, sy - 0.7, dx1, dimY - 0.7);
      drawDimLine(ctx, dx2, sy - 0.7, dx2, dimY - 0.7);
      drawDimLine(ctx, dx1, dimY, dx2, dimY);
      drawDimLine(ctx, dx1 - 0.45, dimY + 0.45, dx1 + 0.45, dimY - 0.45);
      drawDimLine(ctx, dx2 - 0.45, dimY + 0.45, dx2 + 0.45, dimY - 0.45);
      text(ctx, fmtInt(cellW) + ' мм', (dx1 + dx2) / 2, dimY - 0.9, 600, 2.25, C.blue, 'center');

      var dimX = sx - 5.0;
      var dy1 = oy, dy2 = oy + ch;
      drawDimLine(ctx, sx - 0.7, dy1, dimX - 0.7, dy1);
      drawDimLine(ctx, sx - 0.7, dy2, dimX - 0.7, dy2);
      drawDimLine(ctx, dimX, dy1, dimX, dy2);
      drawDimLine(ctx, dimX - 0.45, dy1 + 0.45, dimX + 0.45, dy1 - 0.45);
      drawDimLine(ctx, dimX - 0.45, dy2 + 0.45, dimX + 0.45, dy2 - 0.45);
      ctx.save();
      ctx.translate(sx - 2.9, (dy1 + dy2) / 2);
      ctx.rotate(-Math.PI / 2);
      text(ctx, fmtInt(cellH) + ' мм', 0, 0, 600, 2.25, C.blue, 'center');
      ctx.restore();
    }

    /* варианты раскладки и деталь */
    var chips = [];
    chips.push({
      label: 'Без поворота · ' + result.normal.cols + ' × ' + result.normal.rows + ' = ' + fmtInt(result.normal.capacity),
      chosen: !result.rotated
    });
    var turnedSuffix = result.rotated ? ' · выбрано'
      : (!result.rotate ? ' · запрещён'
        : (result.turned.capacity === result.normal.capacity ? ' · равно' : ' · меньше'));
    chips.push({
      label: 'С поворотом · ' + result.turned.cols + ' × ' + result.turned.rows + ' = ' + fmtInt(result.turned.capacity) + turnedSuffix,
      chosen: result.rotated
    });
    chips.push({ label: 'Деталь ' + result.w + ' × ' + result.h + ' мм · зазор 5 мм', chosen: null });

    var chipH = 6.5, chipFont = 2.3, gap = 2.6, padX = 3.0, totalW = 0;
    for (var t = 0; t < chips.length; t++) {
      setFont(ctx, 600, chipFont);
      chips[t].w = ctx.measureText(chips[t].label).width + padX * 2;
      totalW += chips[t].w + (t ? gap : 0);
    }
    if (totalW > 168) {
      var shrink = 168 / totalW;
      chipFont = Math.max(1.95, chipFont * shrink);
      totalW = 0;
      for (var u = 0; u < chips.length; u++) {
        setFont(ctx, 600, chipFont);
        chips[u].w = ctx.measureText(chips[u].label).width + padX * 2;
        totalW += chips[u].w + (u ? gap : 0);
      }
    }
    var cx2 = 21, cyChip = 174.2;
    for (var q = 0; q < chips.length; q++) {
      var chip = chips[q];
      rrectPath(ctx, cx2, cyChip, chip.w, chipH, 1.5);
      if (chip.chosen === true) {
        ctx.fillStyle = C.blue; ctx.fill();
        text(ctx, chip.label, cx2 + padX, cyChip + chipH / 2 + chipFont * 0.36, 600, chipFont, C.white, 'left');
      } else {
        ctx.fillStyle = '#f8f6f1'; ctx.fill();
        ctx.lineWidth = 0.25; ctx.strokeStyle = chip.chosen === null ? C.softLine : C.line; ctx.stroke();
        text(ctx, chip.label, cx2 + padX, cyChip + chipH / 2 + chipFont * 0.36, 500, chipFont, C.muted, 'left');
      }
      cx2 += chip.w + gap;
    }
  }

  function drawCost(ctx, result) {
    card(ctx, 14, 187, 182, 52);
    sectionTitle(ctx, 'СОСТАВ СТОИМОСТИ', 21, 193.8);

    var rows = [
      {
        name: 'Материал',
        detail: ' · ' + fmtInt(result.sheets) + ' ' + plural(result.sheets, ['лист', 'листа', 'листов']) +
          ' × ' + fmtInt(result.sheetRate) + ' ₽',
        amount: result.sheetCost
      },
      {
        name: 'Резка',
        detail: ' · ' + fmtMeters(2 * (result.w + result.h), result.qty) + ' м × ' + fmtInt(result.cutRate) + ' ₽/м',
        amount: result.cutCost
      },
      {
        name: 'Подготовка',
        detail: ' · один раз за заказ',
        amount: result.setup
      }
    ];
    var ys = [202.6, 209.8, 217.0];
    for (var i = 0; i < rows.length; i++) {
      var y = ys[i];
      setFont(ctx, 600, 3.05);
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'left';
      ctx.fillText(rows[i].name, 21, y);
      var nw = ctx.measureText(rows[i].name).width;
      text(ctx, rows[i].detail, 21 + nw, y, 500, 2.45, C.muted, 'left');
      text(ctx, fmtRub(rows[i].amount), 133, y, 700, 3.3, C.ink, 'right');
      if (i < rows.length - 1) {
        ctx.strokeStyle = C.softLine;
        ctx.lineWidth = 0.22;
        ctx.beginPath();
        ctx.moveTo(21, y + 2.2);
        ctx.lineTo(133, y + 2.2);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = '#c9c3b6';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(21, 224.4);
    ctx.lineTo(133, 224.4);
    ctx.stroke();

    text(ctx, 'Итого за партию', 21, 233.6, 700, 4.2, C.ink, 'left');
    fitText(ctx, fmtRub(result.total), 133, 234.0, 800, 7.8, 5.2, 66, C.ink, 'right');

    /* панель стоимости штуки */
    rrectPath(ctx, 138.5, 191.6, 51.5, 43, 2.2);
    ctx.fillStyle = C.blue;
    ctx.fill();
    tracked(ctx, 'СТОИМОСТЬ ШТУКИ', 144, 198.4, 700, 2.0, 'rgba(255,255,255,0.82)', 0.26, 'left');
    fitText(ctx, fmtRub(result.unit), 144, 212.6, 800, 9.2, 5.0, 40.5, C.white, 'left');
    text(ctx, fmtRub(result.total) + ' ÷ ' + fmtInt(result.qty) + ' шт', 144, 219.6, 500, 1.95,
      'rgba(255,255,255,0.8)', 'left');
    text(ctx, 'среднее, округлено до копейки', 144, 227.6, 500, 1.95, 'rgba(255,255,255,0.8)', 'left');
  }

  function drawRates(ctx, result) {
    card(ctx, 14, 243, 86, 41);
    sectionTitle(ctx, 'ТАРИФЫ', 21, 249.6);
    text(ctx, 'условные', 93, 249.4, 500, 2.05, C.muted, 'right');

    var colSheet = 73, colCut = 92;
    text(ctx, 'материал', 21, 255.4, 600, 2.0, C.muted, 'left');
    text(ctx, 'за лист', colSheet, 255.4, 600, 2.0, C.muted, 'right');
    text(ctx, 'за метр', colCut, 255.4, 600, 2.0, C.muted, 'right');

    var keys = ['composite', 'pvc', 'acrylic'];
    var ys = [262.4, 269.0, 275.6];
    for (var i = 0; i < keys.length; i++) {
      var m = MATERIALS[keys[i]], y = ys[i], active = keys[i] === result.material;
      if (active) {
        rrectPath(ctx, 18, y - 3.5, 79, 5.0, 1.2);
        ctx.fillStyle = C.blueSoft;
        ctx.fill();
      } else if (i < keys.length - 1) {
        ctx.strokeStyle = C.softLine;
        ctx.lineWidth = 0.2;
        ctx.beginPath();
        ctx.moveTo(21, y + 1.85);
        ctx.lineTo(93, y + 1.85);
        ctx.stroke();
      }
      text(ctx, m.name, 21, y, active ? 700 : 500, 2.5, active ? C.blueDeep : C.ink, 'left');
      text(ctx, fmtInt(m.sheetRate) + ' ₽', colSheet, y, active ? 700 : 500, 2.5, active ? C.blueDeep : C.ink, 'right');
      text(ctx, fmtInt(m.cutRate) + ' ₽', colCut, y, active ? 700 : 500, 2.5, active ? C.blueDeep : C.ink, 'right');
    }
  }

  function drawNotes(ctx, result) {
    card(ctx, 104, 243, 92, 41);
    sectionTitle(ctx, 'ДОПУЩЕНИЯ', 111, 249.6);

    var bullets = [
      'Тарифы условные, учебный пример. Установка и печать не входят.',
      'Лист 3000 × 1500 мм, поле 10 мм с края, зазор 5 мм. Рез по полному периметру каждой детали.',
      'Только две регулярные сетки: выбрана более вместительная; при равенстве — без поворота. Это не математический оптимум.',
      'Остатки не выкупаются. Подготовка 1 ' + NBSP + '200 ₽ — один раз за заказ.'
    ];
    var xText = 114.5, maxW = 189.5 - xText;
    var topY = 255.2, bottomY = 281.6, size = 2.2, lh = 3.15;
    var linesAll = [], totalH = 0;
    for (var attempt = 0; attempt < 8; attempt++) {
      linesAll = [];
      for (var b = 0; b < bullets.length; b++) {
        setFont(ctx, 500, size);
        var ls = wrapLines(ctx, bullets[b], maxW);
        for (var l = 0; l < ls.length; l++) linesAll.push({ text: ls[l], first: l === 0 });
      }
      lh = size * 1.44;
      totalH = linesAll.length * lh + (bullets.length - 1) * 0.55;
      if (topY + totalH <= bottomY) break;
      size = Math.max(1.95, size - 0.04);
    }
    var y = topY;
    for (var n = 0; n < linesAll.length; n++) {
      if (linesAll[n].first) {
        ctx.fillStyle = C.blue;
        ctx.beginPath();
        ctx.arc(xText - 1.7, y - size * 0.34, 0.42, 0, Math.PI * 2);
        ctx.fill();
        if (n > 0) y += 0.55;
      }
      text(ctx, linesAll[n].text, xText, y, 500, size, '#3c4148', 'left');
      y += lh;
    }
  }

  function drawFooter(ctx, result) {
    text(ctx, 'ЛИСТ · Расчёт партии табличек · ' + result.w + ' × ' + result.h + ' мм · ' + fmtInt(result.qty) + ' шт',
      14, 290.3, 500, 2.15, C.muted, 'left');
    text(ctx, 'Условные тарифы · стр. 1 из 1', 196, 290.3, 500, 2.15, C.muted, 'right');
  }

  function canvas(result) {
    checkResult(result);
    var cv = document.createElement('canvas');
    cv.width = W_A4;
    cv.height = H_A4;
    var ctx = cv.getContext('2d');
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, PW, PH);

    drawHeader(ctx, result);
    drawParams(ctx, result);
    drawLayout(ctx, result);
    drawCost(ctx, result);
    drawRates(ctx, result);
    drawNotes(ctx, result);
    drawFooter(ctx, result);
    return cv;
  }

  window.Cut = { calc: calc, canvas: canvas, download: download };
})();
