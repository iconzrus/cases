/* Сверка — логика демо. Данные только из data.js (результат parse.py по OCR JSON). */
(function () {
  "use strict";
  const D = window.NAKLADNYE_DATA;
  if (!D || !D.docs) { return; }

  const $ = (id) => document.getElementById(id);
  const el = {
    img: $("scan-img"), frame: $("scan-frame"), hl: $("scan-hl"),
    title: $("scan-title"), meta: $("doc-meta"), rows: $("rows"),
    totals: $("totals"), verdict: $("verdict"),
    btnCsv: $("btn-csv"), btnPost: $("btn-post"),
    lightbox: $("lightbox"), lbFrame: $("lightbox-frame"),
    lbImg: $("lightbox-img"), lbHl: $("lightbox-hl"), lbClose: $("lightbox-close"),
    thQty: $("th-qty")
  };

  const S = {
    doc: "701",
    selected: null,
    posted: {},
    qty: { "701": [], "702": [] }
  };
  Object.keys(D.docs).forEach((k) => {
    S.qty[k] = D.docs[k].rows.map((r) => r.qty_text);
  });

  function fmt(n) {
    if (n == null) return "—";
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function parseQty(text) {
    const t = String(text == null ? "" : text).trim().replace(/[\s\u00a0]/g, "");
    if (t === "") return { value: null, why: "empty" };
    if (!/^\d+$/.test(t)) return { value: null, why: "nan" };
    const v = parseInt(t, 10);
    if (v <= 0) return { value: null, why: "zero" };
    return { value: v, why: null };
  }

  function evaluate(key) {
    const doc = D.docs[key];
    const rows = doc.rows.map((r, i) => {
      const qtyText = S.qty[key][i];
      const parsed = parseQty(qtyText);
      const qty = parsed.value;
      const ocrQtyBad = r.qty === null;                 // OCR не дал число
      const edited = qtyText !== r.qty_text;
      const lineSum = (qty != null && r.price != null) ? qty * r.price : null;
      const sumOcr = r.sum_ocr;
      let state;
      if (qty == null) {
        state = (ocrQtyBad && !edited) ? "ocr" : "bad-input";
      } else if (lineSum == null || sumOcr == null || lineSum !== sumOcr) {
        state = "mismatch";
      } else {
        state = "ok";
      }
      return { i, r, qtyText, qty, edited, ocrQtyBad, lineSum, sumOcr, state };
    });

    const allHaveQty = rows.every((x) => x.qty != null);
    const calcTotal = allHaveQty ? rows.reduce((a, x) => a + (x.lineSum || 0), 0) : null;
    const printed = doc.printed_total;
    const diff = (calcTotal != null && printed != null) ? calcTotal - printed : null;

    let status;
    const ocrRow = rows.find((x) => x.state === "ocr");
    const badInput = rows.find((x) => x.state === "bad-input");
    const mismatch = rows.find((x) => x.state === "mismatch" || x.lineSum == null);
    if (ocrRow) status = "ocr";
    else if (badInput) status = "bad-input";
    else if (mismatch) status = "mismatch";
    else if (diff === 0) status = "ok";
    else status = "discrepancy";

    return { key, doc, rows, calcTotal, printed, diff, status, ocrRow, badInput, mismatch };
  }

  function verdictInfo(ev) {
    const d = ev.doc;
    if (ev.status === "ok") {
      return {
        cls: "ok", icon: "✓",
        text: "Сверено: все строки и итог сходятся. Документ можно проводить.",
        stamp: null
      };
    }
    if (ev.status === "ocr") {
      const x = ev.ocrRow;
      return {
        cls: "ocr", icon: "⚠",
        text: "Ошибка OCR: «" + x.qtyText + "» в строке " + (x.i + 1) + " («" + x.r.name +
          "») — введите количество. Проведение запрещено.",
        stamp: { main: "Проверка не пройдена", sub: "OCR" }
      };
    }
    if (ev.status === "bad-input") {
      const x = ev.badInput;
      return {
        cls: "bad", icon: "✕",
        text: "Строка " + (x.i + 1) + " («" + x.r.name + "»): введите целое положительное количество. Проведение запрещено.",
        stamp: { main: "Проверка не пройдена", sub: "Ввод" }
      };
    }
    if (ev.status === "mismatch") {
      const x = ev.mismatch || ev.rows.find((r) => r.state !== "ok");
      return {
        cls: "bad", icon: "✕",
        text: "Строка " + (x.i + 1) + " («" + x.r.name + "»): " + fmt(x.qty) + " × " + fmt(x.r.price) +
          " = " + fmt(x.lineSum) + " ₽, а в документе " + fmt(x.sumOcr) +
          " ₽. Проведение запрещено.",
        stamp: { main: "Расхождение в строке", sub: "Проверка" }
      };
    }
    const diffAbs = ev.diff == null ? null : Math.abs(ev.diff);
    return {
      cls: "bad", icon: "✕",
      text: "Сумма строк " + fmt(ev.calcTotal) + " ₽ ≠ итог документа " + fmt(ev.printed) +
        " ₽. Печатный итог не изменяется, проведение запрещено.",
      stamp: {
        main: "Расхождение " + fmt(diffAbs) + " ₽",
        sub: "Проведение запрещено"
      }
    };
  }

  function overlayStyle(rowIndex) {
    if (rowIndex == null) return null;
    const row = D.docs[S.doc].rows[rowIndex];
    if (!row) return null;
    const H = D.highlight, W = D.image.w, IMG_H = D.image.h;
    const top = (row.y - H.up) / IMG_H * 100;
    const height = (H.up + H.down) / IMG_H * 100;
    const left = H.x0 / W * 100;
    const width = (H.x1 - H.x0) / W * 100;
    return {
      top: top + "%", height: height + "%",
      left: left + "%", width: width + "%"
    };
  }

  function paintHighlight() {
    const st = overlayStyle(S.selected);
    [el.hl, el.lbHl].forEach((node) => {
      if (!node) return;
      if (!st) { node.hidden = true; return; }
      node.hidden = false;
      node.style.top = st.top;
      node.style.height = st.height;
      node.style.left = st.left;
      node.style.width = st.width;
    });
  }

  function selectRow(i) {
    S.selected = i;
    Array.from(el.rows.children).forEach((tr, idx) => {
      tr.classList.toggle("active", idx === i);
    });
    paintHighlight();
  }

  function cell(tr, cls, text) {
    const td = document.createElement("td");
    if (cls) td.className = cls;
    if (text != null) td.textContent = text;
    tr.appendChild(td);
    return td;
  }

  function renderDoc() {
    const doc = D.docs[S.doc];
    document.querySelectorAll(".switch-btn").forEach((b) => {
      const on = b.dataset.doc === S.doc;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    el.title.textContent = "Скан накладной № " + doc.number;
    el.img.src = doc.image;
    el.img.alt = "Скан товарной накладной № " + doc.number + " (демо)";
    el.lbImg.src = doc.image;
    el.thQty.textContent = "OCR";

    el.meta.replaceChildren();
    const metaParts = [
      ["Документ", "№ " + doc.number + " от " + doc.date],
      ["Поставщик", doc.supplier],
      ["Получатель", doc.recipient]
    ];
    metaParts.forEach(([label, value]) => {
      const span = document.createElement("span");
      const b = document.createElement("b");
      b.textContent = label + ": ";
      span.appendChild(b);
      span.appendChild(document.createTextNode(value || "—"));
      el.meta.appendChild(span);
    });
    const demo = document.createElement("span");
    const bd = document.createElement("b");
    bd.textContent = "Статус: ";
    demo.appendChild(bd);
    demo.appendChild(document.createTextNode("Демо-документ, данные вымышлены"));
    el.meta.appendChild(demo);

    el.rows.replaceChildren();
    S.selected = null;
    doc.rows.forEach((r, i) => {
      const tr = document.createElement("tr");
      tr.dataset.row = String(i);
      tr.dataset.name = r.name;
      cell(tr, "td-num", String(i + 1));
      cell(tr, "td-name", r.name);

      const tdQty = cell(tr, "", null);
      const input = document.createElement("input");
      input.type = "text";
      input.className = "qty-input";
      input.inputMode = "numeric";
      input.value = S.qty[S.doc][i];
      input.setAttribute("aria-label", "Количество, строка " + (i + 1) + " " + r.name);
      input.dataset.row = String(i);
      input.addEventListener("input", () => {
        S.qty[S.doc][i] = input.value;
        S.posted[S.doc] = false;
        refresh();
      });
      input.addEventListener("focus", () => selectRow(i));
      tdQty.appendChild(input);

      cell(tr, "td-price", fmt(r.price));
      cell(tr, "td-sum", fmt(r.sum_ocr));
      cell(tr, "td-prod col-prod", "—");
      cell(tr, "td-status col-status", "");

      tr.addEventListener("click", () => selectRow(i));
      el.rows.appendChild(tr);
    });
    refresh();
  }

  function refresh() {
    const ev = evaluate(S.doc);
    const info = verdictInfo(ev);
    const tbody = el.rows;
    ev.rows.forEach((x, i) => {
      const tr = tbody.children[i];
      if (!tr) return;
      const input = tr.querySelector(".qty-input");
      const edited = x.qtyText !== x.r.qty_text;
      input.classList.toggle("ocr-bad", x.state === "ocr");
      input.classList.toggle("num-bad", x.state === "bad-input" || x.state === "mismatch");
      const prodCell = tr.querySelector(".td-prod");
      prodCell.textContent = x.lineSum == null ? "—" : fmt(x.lineSum);
      const stCell = tr.querySelector(".td-status");
      stCell.replaceChildren();
      const badge = document.createElement("span");
      let bcls, btxt;
      if (x.state === "ok") { bcls = "ok"; btxt = "✓ сходится"; }
      else if (x.state === "ocr") { bcls = "ocr"; btxt = "OCR: «" + x.qtyText + "»"; }
      else if (x.state === "bad-input") { bcls = "bad"; btxt = "нужно целое число"; }
      else { bcls = "bad"; btxt = x.edited ? "не сходится" : "≠ сумме"; }
      badge.className = "badge " + bcls;
      badge.textContent = btxt;
      stCell.appendChild(badge);
      tr.dataset.state = x.state;
    });

    const diffAbs = ev.diff == null ? null : Math.abs(ev.diff);
    el.totals.replaceChildren();
    const boxes = [
      {
        cls: "", label: "Итого по строкам (кол-во × цена)",
        value: ev.calcTotal == null ? "—" : fmt(ev.calcTotal) + " ₽",
        note: ev.calcTotal == null ? "есть строки без количества" : "пересчитывается из введённых количеств"
      },
      {
        cls: "printed", label: "Итого в документе (печатный)",
        value: ev.printed == null ? "—" : fmt(ev.printed) + " ₽",
        note: "из скана, не редактируется"
      },
      {
        cls: ev.status === "ok" ? "diff-ok" : (diffAbs ? "diff-bad" : ""),
        label: "Расхождение",
        value: ev.diff == null ? "—" : (ev.diff === 0 ? "0 ₽" : (ev.diff > 0 ? "+" : "−") + fmt(diffAbs) + " ₽"),
        note: ev.diff === 0 ? "строки сходятся с печатным итогом" : (ev.diff == null ? "сначала устраните ошибки строк" : "строки минус печатный итог")
      }
    ];
    boxes.forEach((b) => {
      const box = document.createElement("div");
      box.className = "tot-box " + b.cls;
      const l = document.createElement("span"); l.className = "tot-label"; l.textContent = b.label;
      const v = document.createElement("span"); v.className = "tot-value"; v.textContent = b.value;
      const n = document.createElement("span"); n.className = "tot-note"; n.textContent = b.note;
      box.append(l, v, n);
      el.totals.appendChild(box);
    });

    el.verdict.className = "verdict " + info.cls;
    el.verdict.dataset.status = ev.status;
    el.verdict.replaceChildren();
    if (info.stamp) {
      const stamp = document.createElement("div");
      stamp.className = "stamp";
      const m = document.createElement("span"); m.className = "stamp-main"; m.textContent = info.stamp.main;
      const s = document.createElement("span"); s.className = "stamp-sub"; s.textContent = info.stamp.sub;
      stamp.append(m, s);
      el.verdict.appendChild(stamp);
    }
    const icon = document.createElement("span");
    icon.className = "verdict-icon";
    icon.textContent = S.posted[S.doc] ? "✓" : info.icon;
    const txt = document.createElement("span");
    txt.className = "verdict-text";
    txt.textContent = S.posted[S.doc] ? "Документ № " + ev.doc.number + " проведён (демо)." : info.text;
    el.verdict.append(icon, txt);

    const ok = ev.status === "ok";
    el.btnCsv.disabled = !ok;
    el.btnPost.disabled = !ok || !!S.posted[S.doc];
    el.btnPost.textContent = S.posted[S.doc] ? "Проведён ✓" : (ok ? "Провести документ" : "Проведение запрещено");
    paintHighlight();
  }

  /* CSV: только для сошедшегося документа, без формул (защита от = + - @). */
  function csvCell(v) {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[";\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function buildCsv(key) {
    const ev = evaluate(key);
    if (ev.status !== "ok") throw new Error("Документ не прошёл сверку");
    const doc = ev.doc;
    const lines = [];
    lines.push(["Наименование", "Кол-во", "Цена, руб.", "Сумма, руб.", "Проверка"].map(csvCell).join(";"));
    ev.rows.forEach((x) => {
      lines.push([
        x.r.name, x.qty, x.r.price, x.lineSum, "сходится"
      ].map(csvCell).join(";"));
    });
    lines.push(["Итого", "", "", ev.printed, "сходится"].map(csvCell).join(";"));
    return "\ufeff" + lines.join("\r\n") + "\r\n";
  }

  function csvFileName(key) {
    return key + ".csv";
  }

  function downloadCsv() {
    const key = S.doc;
    const text = buildCsv(key);
    const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = csvFileName(key);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function switchDoc(key) {
    if (!D.docs[key] || key === S.doc) return;
    S.doc = key;
    renderDoc();
  }

  function openLightbox() {
    el.lightbox.hidden = false;
    el.lbImg.src = D.docs[S.doc].image;
    paintHighlight();
  }
  function closeLightbox() { el.lightbox.hidden = true; }

  document.querySelectorAll(".switch-btn").forEach((b) => {
    b.addEventListener("click", () => switchDoc(b.dataset.doc));
  });
  el.frame.addEventListener("click", openLightbox);
  $("zoom-open").addEventListener("click", openLightbox);
  el.lightbox.addEventListener("click", closeLightbox);
  el.lbClose.addEventListener("click", closeLightbox);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLightbox(); });
  el.btnCsv.addEventListener("click", downloadCsv);
  el.btnPost.addEventListener("click", () => {
    const ev = evaluate(S.doc);
    if (ev.status !== "ok") return;
    S.posted[S.doc] = true;
    refresh();
  });

  window.NAKLADNYE = {
    get doc() { return S.doc; },
    get selected() { return S.selected; },
    evaluate: (key) => {
      const ev = evaluate(key || S.doc);
      return {
        key: ev.key, status: ev.status,
        calcTotal: ev.calcTotal, printedTotal: ev.printed, diff: ev.diff,
        rows: ev.rows.map((x) => ({
          i: x.i, name: x.r.name, qtyText: x.qtyText, qty: x.qty,
          price: x.r.price, sumOcr: x.sumOcr, lineSum: x.lineSum, state: x.state
        }))
      };
    },
    csv: (key) => buildCsv(key || S.doc),
    selectRow
  };

  renderDoc();
})();
