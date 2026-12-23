// wall.js - жест «Стена в разрезе» в секции .wall (site.html).
// Холст 2D: слева ночь, справа комната, между ними стена: доска 20 мм, утеплитель d мм, брус 150 мм.
// Слои окрашены по своей температуре палитрой iron (та же, что в two.js, диапазон -25..+25),
// поверх тонкая процедурная текстура. Линия температуры #fbf7f0 2px, ручка на внешней грани утеплителя.

const stage = document.getElementById('wall-stage');
const canvas = document.getElementById('wall-canvas');
const range = document.getElementById('wall-range');
const mmEl = document.getElementById('wall-mm');
const inEl = document.getElementById('wall-in');
const kwhEl = document.getElementById('wall-kwh');
const ctx = canvas.getContext('2d');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
const isReduced = () => REDUCED.matches;

// Палитра iron из two.js: те же цвета и те же пороги v = (T + 25) / 50.
const P0 = [10, 10, 42], P1 = [59, 15, 112], P2 = [163, 36, 111];
const P3 = [232, 89, 58], P4 = [251, 176, 45], P5 = [255, 247, 209];
function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function iron(v) {
  v = Math.min(1, Math.max(0, v));
  if (v < 0.20) return mix(P0, P1, v / 0.20);
  if (v < 0.40) return mix(P1, P2, (v - 0.20) / 0.20);
  if (v < 0.56) return mix(P2, P3, (v - 0.40) / 0.16);
  if (v < 0.70) return mix(P3, P4, (v - 0.56) / 0.14);
  if (v < 0.94) return mix(P4, P5, (v - 0.70) / 0.24);
  return P5;
}
function rgb(c) {
  return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';
}

// Физика: R = 1/8.7 + 0.15/0.15 + d/0.042 + 1/23 (d в метрах);
// q = 47 / R Вт/м2; внутренняя грань = 22 - q/8.7; кВт*ч за сутки через 150 м2 = q*150*24/1000.
const R_SI = 1 / 8.7, R_TIMBER = 0.15 / 0.15, K_WOOL = 0.042, R_SE = 1 / 23, DT_TOTAL = 47;
function physics(mm) {
  const d = mm / 1000;
  const R = R_SI + R_TIMBER + d / K_WOOL + R_SE;
  const q = DT_TOTAL / R;
  return {
    R, q,
    tIn: 22 - q * R_SI,                  // внутренняя грань бруса
    tTo: 22 - q * (R_SI + R_TIMBER),     // стык бруса и утеплителя
    tIo: -25 + q * R_SE,                 // наружная грань утеплителя за вентзазором
    kwh: Math.round(q * 150 * 24 / 1000),
  };
}
function fmtTemp(t) {
  const a = Math.abs(t).toFixed(1).replace('.', ',');
  return (t >= 0 ? '+' : '−') + a + '°';
}
function fmtMm(mm) { return Math.round(mm) + ' мм'; }
function fmtKwh(k) { return k + ' кВт·ч'; }

const TAU = 0.09;        // с, сглаживание значения без перелёта
const AUTO_MS = 1400;    // мс, автопоказ 0 -> 200
const AUTO_TO = 200;
const LABEL_BAND = 34;   // px, полоса подписей слоёв внизу холста
const WALL_H_MM = 470;   // мм при d = 300: доска 20 + утеплитель 300 + брус 150
const FONT = "Geologica, 'Segoe UI', system-ui, -apple-system, sans-serif";
const T_BOARD_IN = -25 + 0.35; // фасад вентилируемый: доска чуть теплее улицы

let W = 0, H = 0, DPR = 1;
let target = 0, cur = 0;
let lastEmitted = null;
let autoStart = -1, autoDone = false, interacted = false;
let visible = false, rafId = 0, lastTs = 0;
let frames = 0, frameLog = [];
let focusRing = false, drag = null;
let flakes = [];
let tex = { board: null, wool: null, timber: null };

function scaleFor(w) { return w * (w < 760 ? 0.80 : 0.62) / WALL_H_MM; }
function geom(mm) {
  const scale = scaleFor(W);
  const frac = W < 760 ? 0.80 : 0.62;
  const xIn = W * 0.5 + W * frac / 2;   // внутренняя грань бруса стоит на месте
  const xT0 = xIn - 150 * scale;
  const xW0 = xT0 - mm * scale;         // наружная грань утеплителя растёт влево
  const xB0 = xW0 - 20 * scale;
  return { scale, xIn, xT0, xW0, xB0 };
}
// Детерминированный генератор для процедурных текстур.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeTex(wCss, hCss) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(wCss * DPR));
  c.height = Math.max(1, Math.round(hCss * DPR));
  const x = c.getContext('2d');
  x.setTransform(DPR, 0, 0, DPR, 0, 0);
  return { c, x, w: wCss, h: hCss };
}

// Доска и брус: волокна вдоль слоя и мягкие годовые линии.
function buildWoodTexture(wCss, hCss, seed, kind) {
  const t = makeTex(wCss, hCss);
  const x = t.x, r = rng(seed);
  const fibers = Math.max(4, Math.round(wCss / (kind === 'board' ? 4.5 : 7)));
  for (let i = 0; i < fibers; i++) {
    const fx = (i + 0.2 + r() * 0.6) / fibers * wCss;
    const light = r() > 0.45;
    x.strokeStyle = light
      ? 'rgba(255,236,205,' + (0.05 + r() * 0.07).toFixed(3) + ')'
      : 'rgba(10,8,14,' + (0.08 + r() * 0.1).toFixed(3) + ')';
    x.lineWidth = 0.7 + r() * 0.8;
    const amp = 1 + r() * (kind === 'board' ? 1.4 : 2.6);
    const ph = r() * 6.283, k = 1 + r() * 2;
    x.beginPath();
    for (let y = -4; y <= hCss + 4; y += 8) {
      const px = fx + Math.sin(y / hCss * 6.283 * k + ph) * amp;
      if (y === -4) x.moveTo(px, y); else x.lineTo(px, y);
    }
    x.stroke();
  }
  const rings = kind === 'board' ? 2 : 4;
  for (let i = 0; i < rings; i++) {
    x.strokeStyle = 'rgba(12,9,16,' + (0.1 + r() * 0.08).toFixed(3) + ')';
    x.lineWidth = 0.8 + r() * 0.7;
    const x0 = (i + 0.25 + r() * 0.5) / rings * wCss, x1 = x0 + (r() - 0.5) * wCss * 0.06, bend = (r() - 0.5) * wCss * 0.08;
    x.beginPath();
    x.moveTo(x0, -4);
    x.bezierCurveTo(x0 + bend, hCss * 0.33, x1 - bend, hCss * 0.66, x1, hCss + 4);
    x.stroke();
  }
  return t;
}

// Вата: мягкие волнистые волокна.
function buildWoolTexture(wCss, hCss, seed) {
  const t = makeTex(wCss, hCss);
  const x = t.x, r = rng(seed);
  const n = Math.min(220, Math.max(18, Math.round(wCss * hCss / 1500)));
  for (let i = 0; i < n; i++) {
    const cx = r() * wCss, cy = r() * hCss;
    const len = 14 + r() * 30;
    const ang = (r() - 0.5) * 0.9 + (r() > 0.35 ? Math.PI / 2 : 0);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const nx = -sa, ny = ca;
    const w1 = (r() - 0.5) * len * 0.9, w2 = (r() - 0.5) * len * 0.9;
    const light = r() > 0.4;
    x.strokeStyle = light
      ? 'rgba(255,240,220,' + (0.06 + r() * 0.09).toFixed(3) + ')'
      : 'rgba(8,8,16,' + (0.07 + r() * 0.09).toFixed(3) + ')';
    x.lineWidth = 0.8 + r() * 0.6;
    x.beginPath();
    x.moveTo(cx - ca * len / 2, cy - sa * len / 2);
    x.bezierCurveTo(
      cx + nx * w1 - ca * len * 0.18, cy + ny * w1 - sa * len * 0.18,
      cx + nx * w2 + ca * len * 0.18, cy + ny * w2 + sa * len * 0.18,
      cx + ca * len / 2, cy + sa * len / 2);
    x.stroke();
  }
  // три длинные мягкие волны поперёк
  for (let i = 0; i < 3; i++) {
    const y0 = (i + 0.5 + (r() - 0.5) * 0.4) / 3 * hCss;
    x.strokeStyle = 'rgba(255,244,228,0.09)';
    x.lineWidth = 1 + r();
    x.beginPath();
    for (let px = 0; px <= wCss; px += 6) {
      const py = y0 + Math.sin(px / wCss * 6.283 * (2 + i) + i * 1.7) * (6 + i * 2);
      if (px === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
  }
  return t;
}

function buildTextures() {
  if (!W || !H) return;
  const wallH = Math.max(40, H - LABEL_BAND);
  const scale = scaleFor(W);
  tex.board = buildWoodTexture(20 * scale, wallH, 11, 'board');
  tex.wool = buildWoolTexture(300 * scale, wallH, 23);
  tex.timber = buildWoodTexture(150 * scale, wallH, 37, 'timber');
}

// Градиент слоя по палитре iron: узлы палитры дают точные остановки при линейной T(x).
function tempGradient(x0, x1, T0, T1) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  const knots = [-15, -5, 3, 10, 22];
  const lo = Math.min(T0, T1), hi = Math.max(T0, T1);
  const pts = [T0, T1];
  for (const k of knots) if (k > lo && k < hi) pts.push(k);
  pts.sort((a, b) => a - b);
  for (const T of pts) {
    const u = T1 === T0 ? 0 : (T - T0) / (T1 - T0);
    g.addColorStop(Math.min(1, Math.max(0, u)), rgb(iron((T + 25) / 50)));
  }
  return g;
}
function fillLayer(x0, x1, T0, T1, texture, cropRight) {
  const wallH = H - LABEL_BAND;
  if (x1 - x0 < 0.3) return;
  ctx.fillStyle = tempGradient(x0, x1, T0, T1);
  ctx.fillRect(x0, 0, x1 - x0, wallH);
  if (!texture) return;
  const tw = texture.c.width, th = texture.c.height;
  let sx = 0, sw = tw;
  if (cropRight !== undefined) {
    sw = Math.max(1, Math.round(tw * Math.min(1, Math.max(0, cropRight))));
    sx = tw - sw;
  }
  ctx.drawImage(texture.c, sx, 0, sw, th, x0, 0, x1 - x0, wallH);
}

function initSnow() {
  const n = Math.min(60, Math.max(12, Math.round(W / 34)));
  flakes = [];
  for (let i = 0; i < n; i++) {
    flakes.push({
      x: Math.random() * W, y: Math.random() * H,
      r: 0.7 + Math.random() * 1.5, vy: 9 + Math.random() * 16,
      vx: -4 + Math.random() * 8, ph: Math.random() * 6.283,
      a: 0.22 + Math.random() * 0.45,
    });
  }
}
function stepSnow(dt) {
  for (const f of flakes) {
    f.y += f.vy * dt;
    f.x += (f.vx + Math.sin(f.ph + f.y * 0.012) * 6) * dt;
    if (f.y > H + 3) { f.y = -3; f.x = Math.random() * W; }
    if (f.x < -3) f.x += W; else if (f.x > W + 3) f.x -= W;
  }
}
function draw() {
  if (!W || !H) return;
  const p = physics(cur);
  const g = geom(cur);
  const wallH = H - LABEL_BAND;
  const yTop = Math.round(H * 0.17);
  const yBot = Math.round(H * 0.76);
  const yOf = (T) => yBot - (T + 25) / 47 * (yBot - yTop);
  const narrow = W < 760;

  ctx.clearRect(0, 0, W, H);

  // Улица: холодная ночь #0b1626 к #16304d (фон, он же под полосой подписей).
  const sg = ctx.createLinearGradient(0, 0, Math.max(1, g.xIn), 0);
  sg.addColorStop(0, '#0b1626');
  sg.addColorStop(1, '#16304d');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, H);

  // Комната: тёплый свет от #3a2413 у стены к #f2b45c на 18% непрозрачности.
  ctx.fillStyle = '#0c1626';
  ctx.fillRect(g.xIn, 0, W - g.xIn, H);
  const rg = ctx.createLinearGradient(g.xIn, 0, Math.max(g.xIn + 1, W), 0);
  rg.addColorStop(0, 'rgba(58, 36, 19, 1)');
  rg.addColorStop(1, 'rgba(242, 180, 92, 0.18)');
  ctx.fillStyle = rg;
  ctx.fillRect(g.xIn, 0, W - g.xIn, H);

  // Снежинки только на улице и только без reduced motion.
  if (!isReduced() && g.xB0 > 2) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, g.xB0, H);
    ctx.clip();
    ctx.fillStyle = '#e8f0fb';
    for (const f of flakes) {
      if (f.x > g.xB0 + 2) continue;
      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, 6.283);
      ctx.fill();
    }
    ctx.restore();
  }

  // Слои стены: доска 20 мм, утеплитель d, брус 150 мм.
  fillLayer(g.xB0, g.xW0, -25, T_BOARD_IN, tex.board);
  if (cur > 0.05) fillLayer(g.xW0, g.xT0, p.tIo, p.tTo, tex.wool, cur / 300);
  fillLayer(g.xT0, g.xIn, p.tTo, p.tIn, tex.timber);

  // Тонкие швы между слоями.
  ctx.strokeStyle = 'rgba(6, 10, 20, 0.55)';
  ctx.lineWidth = 1;
  for (const sx of [g.xB0, g.xW0, g.xT0, g.xIn]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, wallH);
    ctx.stroke();
  }

  // Линия температуры 2px #fbf7f0: -25 снаружи, наклоны в слоях, +22 в комнате.
  const risePx = Math.min(narrow ? 14 : 36, Math.max(8, (W - g.xIn) * 0.6));
  const pts = [
    [0, -25], [g.xB0, -25], [g.xW0, T_BOARD_IN], [g.xW0, p.tIo],
    [g.xT0, p.tTo], [g.xIn, p.tIn], [g.xIn + risePx, 22], [W, 22],
  ];
  ctx.strokeStyle = '#fbf7f0';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach(([px, T], i) => {
    const py = yOf(T);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();

  const label = (text, x, ty, align, font, fill, stroke) => {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    if (stroke) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = stroke;
      ctx.strokeText(text, x, ty);
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, x, ty);
  };
  const halo = 'rgba(8, 13, 24, 0.72)';

  // Кружок на внутренней грани и текущая температура рядом с ним.
  const dotY = yOf(p.tIn);
  ctx.beginPath();
  ctx.arc(g.xIn, dotY, 6.5, 0, 6.283);
  ctx.fillStyle = '#0c1626';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(g.xIn, dotY, 4.5, 0, 6.283);
  ctx.fillStyle = '#fbf7f0';
  ctx.fill();

  const curFont = (narrow ? '500 14px ' : '500 16px ') + FONT;
  const curTxt = fmtTemp(p.tIn);
  if (W - g.xIn > 84) label(curTxt, g.xIn + 12, dotY - 9, 'left', curFont, '#fbf7f0', halo);
  else label(curTxt, W - 8, dotY + 28, 'right', curFont, '#fbf7f0', halo);

  // Подписи у концов линии.
  label('−25°', 12, yOf(-25) - 10, 'left', '500 14px ' + FONT, '#f3efe8', halo);
  label('+22°', W - 10, yOf(22) + (W - g.xIn > 84 ? 20 : -9), 'right', '500 14px ' + FONT, '#f3efe8', halo);

  // Подписи слоёв 14px под своими слоями; утеплитель скрыт, когда слой уже текста.
  const labelY = wallH + (narrow ? 20 : 21);
  const layerFont = '500 14px ' + FONT;
  const layerCol = 'rgba(243, 239, 232, 0.86)';
  label('доска', (g.xB0 + g.xW0) / 2, labelY, 'center', layerFont, layerCol, null);
  ctx.font = layerFont;
  const woolW = ctx.measureText('утеплитель').width;
  const boardW = ctx.measureText('доска').width;
  const boardR = (g.xB0 + g.xW0) / 2 + boardW / 2;
  const woolL = (g.xW0 + g.xT0) / 2 - woolW / 2;
  if (g.xT0 - g.xW0 >= woolW + 18 && woolL - boardR >= 6) {
    label('утеплитель', (g.xW0 + g.xT0) / 2, labelY, 'center', layerFont, layerCol, null);
  }
  label('брус', (g.xT0 + g.xIn) / 2, labelY, 'center', layerFont, layerCol, null);

  // Ручка: тёплая полоса на внешней грани утеплителя и два шеврона.
  const hx = g.xW0;
  const cy = Math.round(wallH * 0.5);
  ctx.fillStyle = '#f2b45c';
  ctx.fillRect(hx - 2, 0, 4, wallH);
  const chevron = (dir) => {
    const bx = hx + dir * 11;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(bx - dir * 3.5, cy - 9);
      ctx.lineTo(bx + dir * 3.5, cy);
      ctx.lineTo(bx - dir * 3.5, cy + 9);
    };
    path();
    ctx.strokeStyle = 'rgba(6, 10, 20, 0.6)';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    path();
    ctx.strokeStyle = '#f2b45c';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  };
  chevron(-1);
  chevron(1);

  // Фокус с клавиатуры: кольцо 2px вокруг ручки.
  if (focusRing) {
    ctx.strokeStyle = '#f2b45c';
    ctx.lineWidth = 2;
    const rw = 18, rh = 36;
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(hx - rw, cy - rh, rw * 2, rh * 2, 10);
      ctx.stroke();
    } else {
      ctx.strokeRect(hx - rw, cy - rh, rw * 2, rh * 2);
    }
  }
}
function setTarget(v) {
  v = Math.min(300, Math.max(0, v));
  target = v;
  const im = Math.round(v);
  if (im !== lastEmitted) {
    lastEmitted = im;
    document.documentElement.dataset.mm = String(im);
    range.value = String(im);
    range.setAttribute('aria-valuetext', im + ' миллиметров');
    window.dispatchEvent(new CustomEvent('wall:change', { detail: { mm: im } }));
  }
  if (isReduced()) {
    cur = target;
    syncText();
    draw();
  }
}

function syncText() {
  const p = physics(cur);
  const mmTxt = fmtMm(cur);
  if (mmEl.textContent !== mmTxt) mmEl.textContent = mmTxt;
  const inTxt = fmtTemp(p.tIn);
  if (inEl.textContent !== inTxt) inEl.textContent = inTxt;
  const kTxt = fmtKwh(p.kwh);
  if (kwhEl.textContent !== kTxt) kwhEl.textContent = kTxt;
}

function touchUser() {
  interacted = true;
  autoStart = -1;
}
function maybeAuto() {
  if (autoDone || interacted || isReduced()) return;
  autoDone = true;
  autoStart = performance.now();
}

function frame(ts) {
  rafId = 0;
  if (!visible || document.hidden || isReduced()) return;
  frames++;
  frameLog.push(ts);
  if (frameLog.length > 900) frameLog.shift();
  let dt = lastTs ? (ts - lastTs) / 1000 : 0;
  lastTs = ts;
  dt = Math.min(0.05, Math.max(0, dt));

  // Автопоказ: цель едет 0 -> 200 мм за 1.4 с, ease-out.
  if (autoStart >= 0) {
    const prog = Math.min(1, Math.max(0, (ts - autoStart) / AUTO_MS));
    if (prog >= 1) { autoStart = -1; setTarget(AUTO_TO); }
    else { const e = 1 - Math.pow(1 - prog, 3); setTarget(AUTO_TO * e); }
  }

  // Значение догоняет цель без перелёта.
  cur += (target - cur) * (1 - Math.exp(-dt / TAU));
  if (Math.abs(target - cur) < 0.02) cur = target;

  stepSnow(dt);
  syncText();
  draw();
  rafId = requestAnimationFrame(frame);
}

function schedule() {
  if (rafId || !visible || document.hidden || isReduced()) return;
  lastTs = 0;
  rafId = requestAnimationFrame(frame);
}
function stopLoop() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
}

function resize() {
  const r = stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width));
  const h = Math.max(1, Math.round(r.height));
  DPR = Math.min(2, window.devicePixelRatio || 1);
  if (w !== W || h !== H) { W = w; H = h; initSnow(); }
  canvas.width = Math.max(1, Math.round(W * DPR));
  canvas.height = Math.max(1, Math.round(H * DPR));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildTextures();
  syncText();
  draw();
  schedule();
}

new ResizeObserver(() => resize()).observe(stage);

// Цикл кадров идёт, только пока холст виден и вкладка активна.
new IntersectionObserver((entries) => {
  for (const e of entries) {
    visible = e.isIntersecting && e.intersectionRatio > 0;
    if (visible && e.intersectionRatio >= 0.45) maybeAuto();
  }
  if (visible) schedule(); else stopLoop();
}, { threshold: [0, 0.02, 0.45, 0.9] }).observe(stage);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop(); else schedule();
});

const onReducedChange = () => {
  if (isReduced()) {
    autoStart = -1;
    autoDone = true;
    cur = target;
    syncText();
    draw();
    stopLoop();
  } else schedule();
};
if (REDUCED.addEventListener) REDUCED.addEventListener('change', onReducedChange);
// Тянуть можно за ручку и в любом месте холста: влево толще, вправо тоньше.
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  touchUser();
  drag = {
    id: e.pointerId, x: e.clientX, y: e.clientY, mm: target,
    touch: e.pointerType !== 'mouse', active: false, scale: scaleFor(W),
  };
  try { stage.setPointerCapture(e.pointerId); } catch (_) { /* без захвата тоже работает */ }
  stage.classList.add('is-drag');
});

function endDrag(e) {
  if (!drag || (e && e.pointerId !== drag.id)) return;
  try { stage.releasePointerCapture(drag.id); } catch (_) { /* уже отпущен */ }
  drag = null;
  stage.classList.remove('is-drag');
}

stage.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.active) {
    if (Math.abs(dx) < 3) {
      if (drag.touch && Math.abs(dy) > 8) endDrag(e); // вертикальный свайп отдаём прокрутке
      return;
    }
    if (drag.touch && Math.abs(dy) > Math.abs(dx)) return;
    drag.active = true;
  }
  setTarget(drag.mm - dx / drag.scale);
});
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

// Нативный input range: клавиатура и скринридер. Влево = толще, вправо = тоньше.
range.addEventListener('keydown', (e) => {
  const k = e.key;
  let next = null;
  if (k === 'ArrowLeft' || k === 'ArrowUp') next = Math.round(target) + 10;
  else if (k === 'ArrowRight' || k === 'ArrowDown') next = Math.round(target) - 10;
  else if (k === 'PageUp') next = Math.round(target) + 30;
  else if (k === 'PageDown') next = Math.round(target) - 30;
  else if (k === 'Home') next = 300;
  else if (k === 'End') next = 0;
  if (next === null) return;
  e.preventDefault();
  touchUser();
  setTarget(next);
});
// Если значение меняет вспомогательная технология.
range.addEventListener('input', () => {
  const v = parseFloat(range.value);
  if (!Number.isFinite(v)) return;
  touchUser();
  setTarget(v);
});
range.addEventListener('focus', () => { focusRing = true; draw(); });
range.addEventListener('blur', () => { focusRing = false; draw(); });

function init() {
  resize();
  if (isReduced()) {
    autoDone = true;
    cur = AUTO_TO;
    setTarget(AUTO_TO);
  } else {
    cur = 0;
    setTarget(0);
  }
  syncText();
  draw();
  schedule();
}
init();
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { draw(); });
}

// Состояние для проверок tools/check_wall.py.
window.__wall = {
  get state() {
    return {
      mm: cur, target, emitted: lastEmitted, visible, auto: autoStart >= 0,
      frames, focusRing, reduced: isReduced(), dragging: !!(drag && drag.active),
      w: W, h: H, dpr: DPR, scale: W ? scaleFor(W) : 0, snow: flakes.length,
      geom: W ? geom(cur) : null,
    };
  },
  get log() { return frameLog.slice(); },
  clearLog() { frameLog = []; },
  set(mm) { touchUser(); setTarget(mm); },
};
