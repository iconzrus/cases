/* Ход работ — лист A4 (1654×2339, 200 dpi) и настоящий PDF из JPEG.
   Механизм PDF (canvas -> JPEG -> PDF с /DCTDecode) адаптирован из cases-site/raskroy/engine.js. */
(function () {
  'use strict';

  var W = 1654, H = 2339, K = W / 210; /* px на мм */
  var C = {
    bg: '#f2f0e9', card: '#fffdf9', empty: '#f7f5ef', ink: '#1f221c', muted: '#686c5e',
    line: '#dcd7ca', soft: '#eae5d9', faint: '#c6c0b0',
    olive: '#363c2f', olive2: '#4c5340', oliveSoft: '#e7e9df',
    orange: '#e2701f', orangeDeep: '#b04d0c', orangeSoft: '#fbeadf', orangeLine: '#efc4a6',
    ok: '#45602f', okSoft: '#e8eedf', white: '#ffffff'
  };
  var FONT = '"Segoe UI", Arial, sans-serif';

  /* ---------- PDF (адаптировано из raskroy/engine.js) ---------- */
  function pad10(n) { var s = String(n); while (s.length < 10) s = '0' + s; return s; }
  function b64ToBytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function asciiBytes(str) {
    var out = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 255;
    return out;
  }
  function buildPdf(jpegBytes, imgW, imgH) {
    var chunks = [], offset = 0, offs = [0, 0, 0, 0, 0, 0];
    function push(u8) { chunks.push(u8); offset += u8.length; }
    function put(str) { push(asciiBytes(str)); }
    function startObj(n) { offs[n] = offset; put(n + ' 0 obj\n'); }
    function endObj() { put('\nendobj\n'); }

    put('%PDF-1.4\n');
    push(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
    startObj(1); put('<< /Type /Catalog /Pages 2 0 R >>'); endObj();
    startObj(2); put('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'); endObj();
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

    var xrefPos = offset, xref = 'xref\n0 6\n0000000000 65535 f \n';
    for (var i = 1; i <= 5; i++) xref += pad10(offs[i]) + ' 00000 n \n';
    xref += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n';
    put(xref);

    var out = new Uint8Array(offset), pos = 0;
    for (var c = 0; c < chunks.length; c++) { out.set(chunks[c], pos); pos += chunks[c].length; }
    return out;
  }
  function canvasToJpegBytes(cv, quality) {
    var dataUrl = cv.toDataURL('image/jpeg', quality || 0.92);
    return b64ToBytes(dataUrl.slice(dataUrl.indexOf(',') + 1));
  }
  function canvasToPdfBytes(cv) {
    return buildPdf(canvasToJpegBytes(cv, 0.92), cv.width, cv.height);
  }

  /* ---------- фото: лист 2×2, sourceRect в drawImage ---------- */
  function photoRect(idx, natW, natH) {
    var sw = Math.floor(natW / 2), sh = Math.floor(natH / 2);
    return { sx: (idx % 2) * sw, sy: Math.floor(idx / 2) * sh, sw: sw, sh: sh };
  }
  /* Фото с файла: вписываем по центру (cover) в рамку 3:2. */
  function drawCover(ctx, img, dx, dy, dw, dh) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    var target = dw / dh, src = iw / ih, sw, sh, sx, sy;
    if (src > target) { sh = ih; sw = ih * target; sx = (iw - sw) / 2; sy = 0; }
    else { sw = iw; sh = iw / target; sx = 0; sy = (ih - sh) / 2; }
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  /* ---------- текст и фигуры в миллиметрах ---------- */
  function setFont(ctx, weight, px) { ctx.font = weight + ' ' + px + 'px ' + FONT; }
  function rrect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }
  function textM(ctx, str, x, y, weight, sizeMm, color, align) {
    setFont(ctx, weight, sizeMm * K);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(str, x * K, y * K);
    ctx.textAlign = 'left';
  }
  function trackW(ctx, str, trackPx) {
    var w = 0;
    for (var i = 0; i < str.length; i++) w += ctx.measureText(str.charAt(i)).width;
    return w + trackPx * Math.max(0, str.length - 1);
  }
  function trackedM(ctx, str, x, y, weight, sizeMm, color, trackMm, align) {
    setFont(ctx, weight, sizeMm * K);
    var tr = trackMm * K, w = trackW(ctx, str, tr);
    var cx = align === 'right' ? x * K - w : (align === 'center' ? x * K - w / 2 : x * K);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    for (var i = 0; i < str.length; i++) {
      ctx.fillText(str.charAt(i), cx, y * K);
      cx += ctx.measureText(str.charAt(i)).width + tr;
    }
  }
  function fitTextM(ctx, str, x, y, weight, sizeMm, minMm, maxWmm, color, align) {
    var s = sizeMm;
    setFont(ctx, weight, s * K);
    var w = ctx.measureText(str).width;
    if (w > maxWmm * K) { s = Math.max(minMm, s * maxWmm * K / w); setFont(ctx, weight, s * K); }
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(str, x * K, y * K);
    ctx.textAlign = 'left';
  }
  function wrapPx(ctx, str, maxWpx) {
    var words = String(str).split(/\s+/), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      if (!words[i]) continue;
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width <= maxWpx || !cur) cur = test;
      else { lines.push(cur); cur = words[i]; }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  /* Текст в блок: уменьшаем кегль, чтобы влез целиком; длинный хвост режем с «…». */
  function fitBlock(ctx, str, maxWmm, maxHmm, maxSizeMm, minSizeMm) {
    str = String(str || '').replace(/\s+/g, ' ').trim();
    if (str.length > 220) str = str.slice(0, 219) + '…';
    var maxW = maxWmm * K, maxH = maxHmm * K, s, lh, lines, maxLines, i;
    for (s = maxSizeMm; s >= minSizeMm - 1e-6; s -= 0.15) {
      setFont(ctx, 500, s * K);
      lh = s * 1.3 * K;
      maxLines = Math.max(1, Math.floor(maxH / lh));
      lines = wrapPx(ctx, str, maxW);
      if (lines.length <= maxLines) return { sizeMm: s, lhMm: s * 1.3, lines: lines };
    }
    s = minSizeMm; setFont(ctx, 500, s * K);
    lh = s * 1.3 * K; maxLines = Math.max(1, Math.floor(maxH / lh));
    lines = wrapPx(ctx, str, maxW);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
      lines[maxLines - 1] = last.replace(/[\s,.;:!?—–-]+$/, '') + '…';
    }
    return { sizeMm: s, lhMm: s * 1.3, lines: lines };
  }

  /* ---------- рисование листа ---------- */
  function chip(ctx, label, x, y, bg, fg, borderMm) {
    setFont(ctx, 800, 2.15 * K);
    var tr = 0.06 * K, tw = trackW(ctx, label, tr), w = tw / K + 5.2, h = 4.8;
    rrect(ctx, x * K, y * K, w * K, h * K, 1.5 * K);
    if (bg) { ctx.fillStyle = bg; ctx.fill(); }
    if (borderMm) { ctx.lineWidth = borderMm * K; ctx.strokeStyle = fg; ctx.stroke(); }
    trackedM(ctx, label, x + 2.6, y + 3.42, 800, 2.15, fg, 0.06, 'left');
    return w;
  }

  function tile(ctx, item, images, dx, dy, dw, dh) {
    var img = null, rect = null;
    if (item.kind === 'sprite') {
      img = images.sprite;
      if (!img || !img.naturalWidth) return;
      rect = photoRect(item.idx, img.naturalWidth, img.naturalHeight);
    } else {
      img = images.files && images.files[item.src];
      if (!img || !img.naturalWidth) return;
    }
    ctx.save();
    rrect(ctx, dx * K, dy * K, dw * K, dh * K, 1.6 * K);
    ctx.clip();
    if (rect) ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, dx * K, dy * K, dw * K, dh * K);
    else drawCover(ctx, img, dx * K, dy * K, dw * K, dh * K);
    ctx.restore();
    rrect(ctx, dx * K, dy * K, dw * K, dh * K, 1.6 * K);
    ctx.lineWidth = 0.3 * K; ctx.strokeStyle = '#c9c3b3'; ctx.stroke();
  }

  function drawDay(ctx, d, rep, ry, rh, images) {
    var x = 12, w = 186;
    var hasRep = !!rep;
    var photos = hasRep && rep.photos ? rep.photos : [];
    var n = photos.length;
    var noPhoto = hasRep && n === 0;

    rrect(ctx, x * K, ry * K, w * K, rh * K, 2.2 * K);
    ctx.fillStyle = hasRep ? (noPhoto ? '#fffaf4' : C.card) : C.empty;
    ctx.fill();
    if (!hasRep) {
      ctx.setLineDash([1.7 * K, 1.2 * K]); ctx.lineWidth = 0.42 * K; ctx.strokeStyle = C.faint; ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.lineWidth = noPhoto ? 0.5 * K : 0.3 * K; ctx.strokeStyle = noPhoto ? C.orangeLine : C.line; ctx.stroke();
    }
    if (noPhoto) { rrect(ctx, x * K, ry * K, 1.7 * K, rh * K, 0.85 * K); ctx.fillStyle = C.orange; ctx.fill(); }

    var dc = 19.2;
    textM(ctx, d.wd, dc, ry + 7.25, 800, 2.15, C.olive2, 'center');
    textM(ctx, String(d.num), dc, ry + 17.6, 800, 7.6, C.ink, 'center');
    textM(ctx, d.mon, dc, ry + 22.9, 600, 2.3, C.muted, 'center');
    ctx.fillStyle = C.soft; ctx.fillRect(35.4 * K, (ry + 4.6) * K, 0.28 * K, (rh - 9.2) * K);

    if (!hasRep) {
      var chY = ry + (rh - 4.8) / 2 - 2.4;
      chip(ctx, 'ОТЧЁТА НЕТ', 40, chY, '#ece9df', C.muted, 0);
      textM(ctx, 'Прораб не присылал отчёт за этот день.', 40, chY + 9.0, 500, 2.75, C.muted, 'left');
      return;
    }
    var pw = 29, ph = 19.33, pgap = 2;
    var photosW = n ? n * pw + (n - 1) * pgap : 0;
    var photosX = 196 - photosW;
    var textMaxW = (n ? photosX - 4 : 196) - 40;
    var label = n ? ('ОТЧЁТ · ' + n + ' ФОТО') : 'БЕЗ ФОТО';
    chip(ctx, label, 40, ry + 3.5, n ? C.okSoft : C.orange, n ? C.ok : C.white, 0);
    var block = fitBlock(ctx, rep.text, textMaxW, rh - 10.0 - 2.6, 2.68, 2.05);
    var by = ry + 10.0;
    setFont(ctx, 500, block.sizeMm * K);
    ctx.fillStyle = C.ink; ctx.textAlign = 'left';
    for (var li = 0; li < block.lines.length; li++) {
      ctx.fillText(block.lines[li], 40 * K, (by + li * block.lhMm + block.sizeMm * 0.86) * K);
    }
    var py = ry + (rh - ph) / 2;
    for (var p = 0; p < n; p++) {
      tile(ctx, photos[p], images, photosX + p * (pw + pgap), py, pw, ph);
    }
  }

  /* opts: {days:[{date,wd,num,mon}], reports:[{date,text,photos:[{kind:'sprite',idx}|{kind:'file',src}]}],
            weekLabel, monthGen, images:{sprite:Image, files:{src:Image}}} */
  function renderSheet(opts) {
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d', { alpha: false });
    var days = opts.days || [], reports = opts.reports || [];
    var weekLabel = opts.weekLabel || '', monthGen = opts.monthGen || '';
    var images = opts.images || {};
    var byDate = {}, i, r;
    for (r = 0; r < reports.length; r++) byDate[reports[r].date] = reports[r];
    var repCount = 0, photoCount = 0, noPhoto = [];
    for (i = 0; i < days.length; i++) {
      var rep = byDate[days[i].date];
      if (rep) {
        repCount++;
        var pc = (rep.photos || []).length;
        photoCount += pc;
        if (!pc) noPhoto.push(days[i]);
      }
    }

    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

    /* шапка: оливково-графит и строительный оранжевый */
    var hh = 36;
    ctx.fillStyle = C.olive; ctx.fillRect(0, 0, W, hh * K);
    ctx.fillStyle = C.orange; ctx.fillRect(0, (hh - 1.9) * K, W, 1.9 * K);
    rrect(ctx, 12 * K, 8.4 * K, 11.4 * K, 11.4 * K, 2.4 * K); ctx.fillStyle = C.orange; ctx.fill();
    rrect(ctx, 14.9 * K, 10.6 * K, 5.6 * K, 7 * K, 0.9 * K); ctx.fillStyle = C.white; ctx.fill();
    ctx.strokeStyle = C.olive; ctx.lineWidth = 0.72 * K; ctx.lineCap = 'round';
    for (var ly = 0; ly < 3; ly++) {
      ctx.beginPath();
      ctx.moveTo(15.6 * K, (12.2 + ly * 1.75) * K);
      ctx.lineTo((ly === 2 ? 18.4 : 19.8) * K, (12.2 + ly * 1.75) * K);
      ctx.stroke();
    }
    trackedM(ctx, 'ХОД РАБОТ', 27, 16.8, 800, 6.3, C.white, 0.5, 'left');
    textM(ctx, 'журнал объекта · недельный отчёт', 27.2, 22.8, 500, 2.6, '#cfd3c5', 'left');
    textM(ctx, 'Объект: квартира 54 м² · ремонт под ключ', 27.2, 29.6, 600, 2.75, '#f0eee6', 'left');
    var bw = 21, bh = 6.2, bx = 198 - bw, by = 7.8;
    rrect(ctx, bx * K, by * K, bw * K, bh * K, 1.8 * K); ctx.fillStyle = C.orange; ctx.fill();
    trackedM(ctx, 'ДЕМО', bx + bw / 2, by + 4.35, 800, 2.5, C.white, 0.22, 'center');
    textM(ctx, weekLabel, 198, 21.6, 700, 3.65, C.white, 'right');
    textM(ctx, 'пример · данные и отчёты вымышлены', 198, 27.4, 500, 2.4, '#cfd3c5', 'right');

    /* сводка */
    var sx0 = 12, sy0 = 40.6, sh = 11.6, sgap = 2.6, sw = (186 - sgap * 3) / 4;
    var cards = [
      { k: 'ОТЧЁТОВ', v: String(repCount), u: ' из ' + days.length, warn: false },
      { k: 'ФОТО', v: String(photoCount), u: '', warn: false },
      { k: 'БЕЗ ФОТО', v: String(noPhoto.length), u: '', warn: noPhoto.length > 0 },
      { k: 'ДНЕЙ БЕЗ ОТЧЁТА', v: String(days.length - repCount), u: '', warn: false }
    ];
    for (var c = 0; c < cards.length; c++) {
      var cx = sx0 + c * (sw + sgap), cd = cards[c];
      var cn = cd.k === 'БЕЗ ФОТО' && cd.warn;
      rrect(ctx, cx * K, sy0 * K, sw * K, sh * K, 2 * K);
      ctx.fillStyle = C.card; ctx.fill();
      ctx.lineWidth = 0.3 * K; ctx.strokeStyle = cn ? C.orangeLine : C.line; ctx.stroke();
      trackedM(ctx, cd.k, cx + 3.6, sy0 + 4.4, 700, 2.15, cn ? C.orangeDeep : C.muted, 0.05, 'left');
      textM(ctx, cd.v, cx + 3.6, sy0 + 9.6, 800, 4.9, cn ? C.orangeDeep : C.ink, 'left');
      if (cd.u) {
        setFont(ctx, 800, 4.9 * K);
        var vw = ctx.measureText(cd.v).width / K;
        textM(ctx, cd.u, cx + 3.6 + vw + 0.3, sy0 + 9.6, 600, 2.5, C.muted, 'left');
      }
    }

    /* предупреждение про отчёт без фото */
    var wy = 55.2, wh = 11.4;
    if (noPhoto.length) {
      rrect(ctx, 12 * K, wy * K, 186 * K, wh * K, 2 * K); ctx.fillStyle = C.orangeSoft; ctx.fill();
      ctx.lineWidth = 0.35 * K; ctx.strokeStyle = C.orangeLine; ctx.stroke();
      rrect(ctx, 12 * K, wy * K, 2 * K, wh * K, 1 * K); ctx.fillStyle = C.orange; ctx.fill();
      var names = [];
      for (i = 0; i < noPhoto.length && i < 3; i++) names.push(noPhoto[i].num + ' ' + monthGen);
      var list = names.join(', ') + (noPhoto.length > 3 ? ' и ещё ' + (noPhoto.length - 3) : '');
      var warnStr = (noPhoto.length === 1 ? 'Отчёт без фото: ' : 'Отчёты без фото: ') + list +
        '. Снимков нет — в листе стоит пометка «без фото», уточните у прораба.';
      fitTextM(ctx, warnStr, 17.5, wy + 7.15, 600, 2.72, 2.0, 174, C.orangeDeep, 'left');
    } else {
      rrect(ctx, 12 * K, wy * K, 186 * K, wh * K, 2 * K); ctx.fillStyle = C.okSoft; ctx.fill();
      ctx.lineWidth = 0.35 * K; ctx.strokeStyle = '#cbd8ba'; ctx.stroke();
      rrect(ctx, 12 * K, wy * K, 2 * K, wh * K, 1 * K); ctx.fillStyle = '#5c7a40'; ctx.fill();
      fitTextM(ctx, 'Замечаний нет: у всех отчётов недели есть фото.', 17.5, wy + 7.15, 600, 2.72, 2.0, 174, C.ok, 'left');
    }

    /* дни недели */
    var top = 70, bottom = 282.5, gap = 2.2, n0 = Math.max(1, days.length);
    var rh = (bottom - top - gap * (n0 - 1)) / n0;
    for (i = 0; i < days.length; i++) {
      drawDay(ctx, days[i], byDate[days[i].date], top + i * (rh + gap), rh, images);
    }

    /* подвал */
    ctx.fillStyle = C.line; ctx.fillRect(12 * K, 285.6 * K, 186 * K, 0.3 * K);
    textM(ctx, 'Демо-пример · «Ход работ» · локальная имитация бота, данные вымышлены', 12, 290.8, 500, 2.3, C.muted, 'left');
    textM(ctx, 'Лист 1 из 1', 198, 290.8, 600, 2.3, C.muted, 'right');
    return cv;
  }

  window.SHEET = { W: W, H: H, K: K, photoRect: photoRect, buildPdf: buildPdf,
    canvasToJpegBytes: canvasToJpegBytes, canvasToPdfBytes: canvasToPdfBytes, renderSheet: renderSheet };
})();
