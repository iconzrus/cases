// two.js — жест 2 «Тепловизор» (2.html) на общем движке stage.js.
// Ведёшь прибором по дому: в круглом окне линзы та же точка дома в тепловых цветах,
// рядом температура центра и слово зоны. Зажал кнопку (или долгое касание) — весь дом тепловой.
// Пока не трогали, линза сама медленно ходит петлёй (окно, стена, дверь, стена) за 14 с.

import { createStage } from './stage.js';

const hero = document.getElementById('hero');
const canvas = document.getElementById('stage');
const readEl = document.getElementById('thermo-read');
const valEl = document.getElementById('thermo-val');
const zoneEl = document.getElementById('thermo-zone');
const liveEl = document.getElementById('thermo-live');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

// Полный кадр 2560x1440. Мобильная картинка -m: кроп x 1360..2560 (1000x1200).
const IMG_W = 2560, IMG_H = 1440;
const CROP_U0 = 1360 / 2560, CROP_DU = 1200 / 2560;

// Окна и дверь: прямоугольники из one.js (доли полного кадра).
const R = (x0, y0, x1, y1) => [x0 / IMG_W, y0 / IMG_H, x1 / IMG_W, y1 / IMG_H];
const WINDOW_RECTS = [
  R(1524, 482, 1686, 708), R(1866, 380, 2042, 716), R(2524, 400, 2560, 590),
  R(1800, 794, 2046, 1136), R(2536, 800, 2560, 1110),
];
const DOOR_RECT = R(1616, 828, 1724, 1088);

// Петля прогулки в долях полного кадра: окно, стена, дверь, стена.
const WALK = [
  { u: 1608 / IMG_W, v: 598 / IMG_H },   // окно спальни
  { u: 2300 / IMG_W, v: 540 / IMG_H },   // стена между верхними окнами
  { u: 1656 / IMG_W, v: 950 / IMG_H },   // дверь
  { u: 1758 / IMG_W, v: 1005 / IMG_H },  // стена справа от двери
];
const REST = { u: 1760 / IMG_W, v: 620 / IMG_H }; // стена у окна (reduced motion)

const WALK_PERIOD = 14;      // с, круг прогулки
const TAU_FOLLOW = 0.06;     // с, отставание линзы от указателя
const TAU_TEMP = 0.075;      // с, число догоняет температуру (~180 мс до 91%)
const TAU_PRESENCE = 0.11;   // с, линза прячется на тексте и появляется
const RETURN_DELAY = 2500;   // мс, возврат к прогулке после ухода указателя
const RETURN_MS = 1100;      // мс, плавный переход к точке прогулки
const REVEAL_IN = 0.6;       // с, раскрытие на весь кадр
const REVEAL_OUT = 0.45;     // с, сжатие
const LONG_PRESS_MS = 350;   // мс, долгое касание
const TOUCH_LIFT = 70;       // px, линза выше пальца
const KEY_STEP = 28;         // px, шаг стрелок
const FRAME_30 = 1000 / 30;

const FRAGMENT = `
uniform vec4 uLens; // центр линзы и радиус в пикселях буфера, w = видимость 0..1
uniform float uRev; // 0 линза, 1 раскрыта на весь кадр
uniform float uDpr;

vec3 iron(float v) {
  v = clamp(v, 0.0, 1.0);
  vec3 c0 = vec3(0.0392, 0.0392, 0.1647); // #0a0a2a  -25
  vec3 c1 = vec3(0.2314, 0.0588, 0.4392); // #3b0f70  -15
  vec3 c2 = vec3(0.6392, 0.1412, 0.4353); // #a3246f   -5
  vec3 c3 = vec3(0.9098, 0.3490, 0.2275); // #e8593a   +3
  vec3 c4 = vec3(0.9843, 0.6902, 0.1765); // #fbb02d  +10
  vec3 c5 = vec3(1.0000, 0.9647, 0.8157); // #fff6d0  +22
  if (v < 0.20) return mix(c0, c1, v / 0.20);
  if (v < 0.40) return mix(c1, c2, (v - 0.20) / 0.20);
  if (v < 0.56) return mix(c2, c3, (v - 0.40) / 0.16);
  if (v < 0.70) return mix(c3, c4, (v - 0.56) / 0.14);
  if (v < 0.94) return mix(c4, c5, (v - 0.70) / 0.24);
  return c5;
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); // пиксели буфера, y вниз
  vec2 s = p / uRes;
  vec2 uv = coverUv(s);
  vec3 bg = texture(lit, uv).rgb;                         // спокойный кадр: окна горят

  float R = max(uLens.z, 0.0);
  vec2 dl = p - uLens.xy;
  float dist = length(dl);
  float aa = 0.85;
  float inside = 1.0 - smoothstep(R - aa, R + aa, dist);
  inside *= step(0.001, R);

  // Внутри линзы: увеличение 1.18 вокруг центра, у самого края лёгкое искажение.
  // К раскрытию увеличение уходит в 1, чтобы в кадре был весь дом.
  float e = clamp(uRev, 0.0, 1.0);
  float mag = mix(1.18, 1.0, e);
  float rr = clamp(dist / max(R, 1.0), 0.0, 1.0);
  float bend = mix(1.0 + 0.14 * pow(rr, 6.0), 1.0, e);
  vec2 q = uLens.xy + dl * (bend / mag);
  vec2 quv = coverUv(q / uRes);

  vec3 th = iron(texture(heat, quv).r);                   // палитра «железо»
  float lum = dot(texture(dark, quv).rgb, vec3(0.299, 0.587, 0.114));
  float lumB = dot(textureLod(dark, quv, 4.0).rgb, vec3(0.299, 0.587, 0.114));
  float detail = clamp(0.5 + (lum - lumB) * 2.6, 0.0, 1.0);
  th = mix(th, th * (0.35 + 1.30 * detail), 0.25);        // контур деталей из dark, 25%
  float n = hash21(floor(p / max(uDpr, 1.0)) + floor(uTime * 14.0) * 7.13);
  th *= 1.0 + 0.015 * (n * 2.0 - 1.0);                    // шум прибора 1.5%

  vec3 col = mix(bg, th, inside);

  // Мягкая тёмная тень снаружи на 14px CSS.
  float vis = smoothstep(0.0, 0.12, uLens.w);
  float shw = 14.0 * uDpr;
  float st = clamp((dist - R) / max(shw, 1e-3), 0.0, 1.0);
  float shadow = (1.0 - st) * (1.0 - st);
  col = mix(col, col * 0.32, 0.62 * shadow * (1.0 - inside) * vis);

  // Тонкая светлая линия края 1.5px CSS.
  float hw = 0.75 * uDpr;
  float rim = smoothstep(R - hw - aa, R - hw, dist) * (1.0 - smoothstep(R + hw, R + hw + aa, dist));
  col = mix(col, vec3(0.93, 0.96, 1.0), rim * 0.9 * vis);

  // Перекрестие: 4 короткие риски 5..13px от центра, при раскрытии гаснет.
  float cf = (1.0 - smoothstep(0.05, 0.45, e)) * vis;
  vec2 a = abs(dl);
  float t0 = 5.0 * uDpr, t1 = 13.0 * uDpr, thw = 0.75 * uDpr;
  float hx = (1.0 - smoothstep(thw, thw + aa, a.y))
    * smoothstep(t0 - aa, t0, a.x) * (1.0 - smoothstep(t1, t1 + aa, a.x));
  float vy = (1.0 - smoothstep(thw, thw + aa, a.x))
    * smoothstep(t0 - aa, t0, a.y) * (1.0 - smoothstep(t1, t1 + aa, a.y));
  col = mix(col, vec3(1.0, 0.98, 0.94), max(hx, vy) * 0.85 * cf);

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

// --- uniform-массивы: движок читает их каждый кадр, менять можно прямо в onFrame ---
const uLens = new Float32Array([0, 0, 0, 1]);
const uRev = new Float32Array([0]);
const uDpr = new Float32Array([1]);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isReduced = () => REDUCED.matches;

let clock = 0;
let inited = false;
let mode = 'walk';            // walk | return | follow | rest
let pos = { x: 0, y: 0 };     // центр линзы, CSS px от canvas
let target = { x: 0, y: 0 };
let presence = 1, presenceTarget = 1;
let reveal = 0, revealTarget = 0;
let walkT0 = performance.now();
let returnFrom = { x: 0, y: 0 }, returnT = 1;
let engaged = false;
let touch = null;             // { id, cx, cy, timer, fired }
let kbd = false;
let returnTimer = 0;
let tempDisp = null, tempTarget = 0, zoneNow = '', shownZone = '';
let lastValText = '', lastZoneText = '';
let lastOp = -1, lastTransform = '';
let readW = 120, readH = 62, lastRcss = 0;
const maps = { heat: null, depth: null };
let hiddenBoot = document.hidden;   // вкладка была скрыта при загрузке: покажем сразу после возврата
let instantShow = false;
let fadeTimer = 0;

// --- карты heat/depth/poster через 2D canvas, билинейная выборка ---
function loadMap(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0);
        resolve({ w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data });
      } catch (err) { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function sampleMap(map, u, v, ch) {
  if (!map) return 0;
  const fx = clamp(u, 0, 1) * (map.w - 1);
  const fy = clamp(v, 0, 1) * (map.h - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(x0 + 1, map.w - 1), y1 = Math.min(y0 + 1, map.h - 1);
  const ax = fx - x0, ay = fy - y0;
  const d = map.data, w = map.w * 4, k = ch || 0;
  const i00 = y0 * w + x0 * 4 + k, i10 = y0 * w + x1 * 4 + k;
  const i01 = y1 * w + x0 * 4 + k, i11 = y1 * w + x1 * 4 + k;
  const top = d[i00] + (d[i10] - d[i00]) * ax;
  const bot = d[i01] + (d[i11] - d[i01]) * ax;
  return top + (bot - top) * ay;
}

function toStageU(uF, vF) {
  return stage.isMobile ? { u: (uF - CROP_U0) / CROP_DU, v: vF } : { u: uF, v: vF };
}
function toFull(u, v) {
  return stage.isMobile ? { u: CROP_U0 + u * CROP_DU, v } : { u, v };
}
function anchorPx(a) {
  const s = toStageU(a.u, a.v);
  return stage.uvToScreen(s.u, s.v);
}

// Точка мягкой петли на момент now: замкнутый сплайн Катмулла-Рома по 4 точкам,
// скорость ровная по длине хорд, круг за WALK_PERIOD секунд.
function walkPoint(now) {
  const pts = WALK.map(anchorPx);
  const n = pts.length;
  const seg = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    seg.push(len); total += len;
  }
  let phase = ((now - walkT0) / 1000 / WALK_PERIOD) % 1;
  if (phase < 0) phase += 1;
  let d = phase * total;
  let i = 0;
  while (i < n - 1 && d > seg[i]) { d -= seg[i]; i++; }
  const t = clamp(d / seg[i], 0, 1);
  const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
  const t2 = t * t, t3 = t2 * t;
  const c = (a, b, cc, dd) => 0.5 * ((2 * b) + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - dd) * t2 + (-a + 3 * b - 3 * cc + dd) * t3);
  return { x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) };
}

function inRect(r, u, v) { return u >= r[0] && u <= r[2] && v >= r[1] && v <= r[3]; }

// Зоны: окна и дверь по прямоугольникам one.js, остальное по температуре и глубине.
function zoneOf(uF, vF, T, D) {
  for (let i = 0; i < WINDOW_RECTS.length; i++) if (inRect(WINDOW_RECTS[i], uF, vF)) return 'окно';
  if (inRect(DOOR_RECT, uF, vF)) return 'дверь';
  if (D > 0.62) return 'лес';
  if (T < -16.5) return 'снег';
  return 'стена';
}

function fmtTemp(v) {
  const s = Math.abs(v).toFixed(1).replace('.', ',');
  return (v < -0.05 && s !== '0,0' ? '\u2212' : '') + s + '°';
}

function lensRadius() {
  return Math.min(190, Math.max(74, Math.min(stage.width, stage.height) * 0.17));
}
function fullRadius(x, y) {
  const W = stage.width, H = stage.height;
  return Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 10;
}

// --- число и слово зоны рядом с линзой (DOM поверх canvas): светлый текст на тёмной подложке ---
// Прозрачность числа: presence * (1 - reveal) * фактическая прозрачность canvas.
// Она читается каждый кадр; при reduced-motion цикл кадров стоит, поэтому проявление
// canvas (CSS-переход 500 мс) догоняется коротким таймером, пока переход идёт.
function applyReadoutOpacity() {
  const canvasOp = parseFloat(getComputedStyle(canvas).opacity) || 0;
  const target = clamp(presence * (1 - reveal), 0, 1);
  const op = clamp(target * canvasOp, 0, 1);
  const opq = Math.round(op * 40) / 40;
  if (opq !== lastOp) { lastOp = opq; readEl.style.opacity = String(opq); }
  return { target, canvasOp };
}
function syncFade() {
  if (fadeTimer) return;
  const t0 = performance.now();
  fadeTimer = setInterval(() => {
    const { target, canvasOp } = applyReadoutOpacity();
    if (target < 0.01 || canvasOp >= 0.995 || performance.now() - t0 > 2000) {
      clearInterval(fadeTimer); fadeTimer = 0;
    }
  }, 50);
}

// Подложка не закрывает круг, не выходит за экран и не лезет под тексты страницы:
// перебираем 4 стороны, начиная с привычной «справа снизу», и берём первую,
// где зазор до круга >= 10px и нет пересечения с текстовыми блоками.
let uiRects = [];          // текстовые блоки страницы в координатах canvas
function refreshUiRects() {
  const c = canvas.getBoundingClientRect();
  uiRects = [];
  for (const sel of ['.hero-copy', '.hero-head', '.hero-note', '.hero-hint']) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    uiRects.push({ l: r.left - c.left - 4, t: r.top - c.top - 4, r: r.right - c.left + 4, b: r.bottom - c.top + 4 });
  }
}
function hitsUi(x, y) {
  for (let i = 0; i < uiRects.length; i++) {
    const u = uiRects[i];
    if (x < u.r && x + readW > u.l && y < u.b && y + readH > u.t) return true;
  }
  return false;
}
function placeReadout(Rcss) {
  const W = stage.width, H = stage.height;
  const diag = Rcss * Math.SQRT1_2;
  const gap = 14, m = 10;
  const dx = diag + gap;
  const dy = diag + gap * 0.6;
  const cands = [
    [pos.x + dx, pos.y + dy],
    [pos.x - dx - readW, pos.y + dy],
    [pos.x + dx, pos.y - dy - readH],
    [pos.x - dx - readW, pos.y - dy - readH],
  ];
  let bx = m, by = m, best = -Infinity;
  for (let i = 0; i < cands.length; i++) {
    const x = clamp(cands[i][0], m, Math.max(m, W - m - readW));
    const y = clamp(cands[i][1], m, Math.max(m, H - m - readH));
    const cx = Math.max(x - pos.x, 0, pos.x - (x + readW));
    const cy = Math.max(y - pos.y, 0, pos.y - (y + readH));
    const clear = Math.hypot(cx, cy) - Rcss;
    const ui = hitsUi(x, y);
    const score = clear - (ui ? 1000 : 0);
    if (score > best) { best = score; bx = x; by = y; }
    if (!ui && clear >= 10) { bx = x; by = y; break; }
  }
  const tr = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0)`;
  if (tr !== lastTransform) { lastTransform = tr; readEl.style.transform = tr; }
}

function updateReadout(Rcss, e) {
  const vt = fmtTemp(tempDisp);
  let sized = false;
  if (vt !== lastValText) { lastValText = vt; valEl.textContent = vt; sized = true; }
  if (shownZone && shownZone !== lastZoneText) {
    lastZoneText = shownZone;
    zoneEl.textContent = shownZone;
    sized = true;
  }
  if (sized) {
    readW = readEl.offsetWidth || readW;
    readH = readEl.offsetHeight || readH;
  }
  placeReadout(Rcss);
  const { target, canvasOp } = applyReadoutOpacity();
  if (target > 0.01 && canvasOp < 0.995) syncFade();
}

function onFrame({ dt }) {
  if (!inited) return false;
  // Вкладка была скрыта при загрузке: после возврата показываем кадр с числом сразу, без 500 мс проявления.
  if (instantShow) {
    instantShow = false;
    canvas.style.transition = 'none';
    canvas.style.opacity = '1';
  }
  const reduced = isReduced();
  const now = performance.now();
  clock += dt;

  // Раскрытие на весь кадр: 600 мс туда, 450 мс обратно.
  if (reveal !== revealTarget) {
    if (reduced) reveal = revealTarget;
    else if (revealTarget > reveal) reveal = Math.min(revealTarget, reveal + dt / REVEAL_IN);
    else reveal = Math.max(revealTarget, reveal - dt / REVEAL_OUT);
  }

  // Позиция линзы.
  if (reduced) {
    if (mode === 'follow') { pos.x = target.x; pos.y = target.y; }
  } else if (mode === 'return') {
    returnT = Math.min(1, returnT + (dt * 1000) / RETURN_MS);
    const wp = walkPoint(now);
    const s = returnT * returnT * (3 - 2 * returnT);
    pos.x = returnFrom.x + (wp.x - returnFrom.x) * s;
    pos.y = returnFrom.y + (wp.y - returnFrom.y) * s;
    if (returnT >= 1) { mode = 'walk'; pos.x = wp.x; pos.y = wp.y; }
  } else if (mode === 'walk') {
    const wp = walkPoint(now);
    pos.x = wp.x; pos.y = wp.y;
  } else if (mode === 'follow') {
    const k = 1 - Math.exp(-dt / TAU_FOLLOW);
    pos.x += (target.x - pos.x) * k;
    pos.y += (target.y - pos.y) * k;
    if (Math.abs(target.x - pos.x) < 0.04) pos.x = target.x;
    if (Math.abs(target.y - pos.y) < 0.04) pos.y = target.y;
  }

  // Видимость: на левом тексте радиус плавно уходит в 0.
  if (presence !== presenceTarget) {
    if (reduced) presence = presenceTarget;
    else {
      presence += (presenceTarget - presence) * (1 - Math.exp(-dt / TAU_PRESENCE));
      if (Math.abs(presenceTarget - presence) < 0.004) presence = presenceTarget;
    }
  }

  // Температура и зона в центре линзы.
  if (maps.heat) {
    const su = stage.screenToUv(pos.x, pos.y);
    const fu = toFull(su.u, su.v);
    const T = (sampleMap(maps.heat, stage.isMobile ? su.u : fu.u, stage.isMobile ? su.v : fu.v) / 255) * 50 - 25;
    const D = sampleMap(maps.depth, stage.isMobile ? su.u : fu.u, stage.isMobile ? su.v : fu.v) / 255;
    tempTarget = T;
    zoneNow = zoneOf(fu.u, fu.v, T, D);
    if (tempDisp === null || reduced) tempDisp = tempTarget;
    else {
      tempDisp += (tempTarget - tempDisp) * (1 - Math.exp(-dt / TAU_TEMP));
      if (Math.abs(tempTarget - tempDisp) < 0.02) tempDisp = tempTarget;
    }
    // Слово зоны меняется вместе с числом, без короткой рассинхронной пары.
    if (!shownZone || reduced || Math.abs(tempDisp - tempTarget) < 0.9) shownZone = zoneNow;
  }

  // Линза: радиус 17% меньшей стороны (74..190), раскрытие на весь кадр.
  const dpr = stage.dpr || 1;
  const e = reveal;
  const baseR = lensRadius();
  const Rcss = (baseR * (1 - e) + fullRadius(pos.x, pos.y) * e) * (presence + (1 - presence) * e);
  lastRcss = Rcss;
  uLens[0] = pos.x * dpr;
  uLens[1] = pos.y * dpr;
  uLens[2] = Rcss * dpr;
  uLens[3] = presence;
  uRev[0] = e;
  uDpr[0] = dpr;

  if (maps.heat && tempDisp !== null) updateReadout(Rcss, e);

  // Нужен ли следующий кадр.
  const tempBusy = tempDisp !== null && Math.abs(tempTarget - tempDisp) > 0.02;
  if (reduced) {
    return mode === 'return' || reveal !== revealTarget || presence !== presenceTarget
      || (mode === 'follow' && (pos.x !== target.x || pos.y !== target.y)) || tempBusy;
  }
  if (mode === 'return') return true;
  if (mode === 'walk') return FRAME_30;
  const movingPos = Math.abs(target.x - pos.x) > 0.03 || Math.abs(target.y - pos.y) > 0.03;
  return movingPos || presence !== presenceTarget || reveal !== revealTarget || tempBusy;
}

function onResize({ width, height, dpr }) {
  uDpr[0] = dpr || 1;
  if (!inited && width > 0 && height > 0) {
    inited = true;
    if (isReduced()) {
      const p = anchorPx(REST);
      pos.x = p.x; pos.y = p.y; target.x = p.x; target.y = p.y; mode = 'rest';
    } else {
      const wp = walkPoint(performance.now());
      pos.x = wp.x; pos.y = wp.y; target.x = wp.x; target.y = wp.y; mode = 'walk';
    }
    readW = readEl.offsetWidth || 120;
    readH = readEl.offsetHeight || 62;
    refreshUiRects();
    lastTransform = '';
  } else if (inited) {
    pos.x = clamp(pos.x, 0, width); pos.y = clamp(pos.y, 0, height);
    target.x = clamp(target.x, 0, width); target.y = clamp(target.y, 0, height);
    refreshUiRects();
    lastTransform = '';
  }
}

// --- события: мышь, касание, клавиатура ---
function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function overUI(e) {
  const t = e.target;
  return !!(t && t.closest && t.closest('.hero-copy, .hero-head, .hero-note, .thermo-read'));
}
function cancelReturn() {
  if (returnTimer) { clearTimeout(returnTimer); returnTimer = 0; }
}
function scheduleReturn() {
  cancelReturn();
  returnTimer = setTimeout(() => { returnTimer = 0; returnToWalk(); }, RETURN_DELAY);
}
function setEngaged() {
  if (engaged) return;
  engaged = true;
  hero.classList.add('is-engaged');
}
function startReveal() {
  revealTarget = 1;
  setEngaged();
  liveSay('Весь дом в тепловизоре');
  if (stage) stage.invalidate();
}
function endReveal() {
  if (revealTarget === 0) return;
  revealTarget = 0;
  if (stage) stage.invalidate();
}
function setTarget(x, y) {
  target.x = clamp(x, 0, stage.width);
  target.y = clamp(y, 0, stage.height);
  if (mode !== 'follow') { mode = 'follow'; returnT = 1; }
  if (isReduced()) { pos.x = target.x; pos.y = target.y; }
}
function returnToWalk() {
  endReveal();
  if (isReduced()) return;
  const wp = walkPoint(performance.now());
  if (presence < 0.05) { pos.x = wp.x; pos.y = wp.y; returnFrom.x = wp.x; returnFrom.y = wp.y; returnT = 1; mode = 'walk'; }
  else { returnFrom.x = pos.x; returnFrom.y = pos.y; returnT = 0; mode = 'return'; }
  presenceTarget = 1;
  if (stage) stage.invalidate();
}
function clearTouch() {
  if (touch) {
    if (touch.timer) clearTimeout(touch.timer);
    touch = null;
  }
}
function cancelTouch() {
  if (!touch) return;
  const fired = touch.fired;
  clearTouch();
  if (fired) endReveal();
  scheduleReturn();
}

function onPointerMove(e) {
  if (!stage.ready || !inited) return;
  const p = canvasPoint(e);
  const inCanvas = p.x >= 0 && p.y >= 0 && p.x <= stage.width && p.y <= stage.height;
  const ui = overUI(e) || !inCanvas;
  if (e.pointerType === 'touch') {
    if (!touch) return;
    if (touch.timer && Math.hypot(e.clientX - touch.cx, e.clientY - touch.cy) > 12) {
      clearTimeout(touch.timer); touch.timer = 0;          // палец пошёл: это не долгое касание
    }
    if (ui) { presenceTarget = 0; return; }
    kbd = false;
    cancelReturn();
    presenceTarget = 1;
    setTarget(p.x, p.y - TOUCH_LIFT);
    if (stage) stage.invalidate();
    return;
  }
  cancelReturn();
  kbd = false;
  if (ui) {
    presenceTarget = 0;
    if (inCanvas) setTarget(p.x, p.y);
    if (stage) stage.invalidate();
    return;
  }
  presenceTarget = 1;
  setTarget(p.x, p.y);
  if (stage) stage.invalidate();
}

function onPointerDown(e) {
  if (!stage.ready || !inited) return;
  const t = e.target;
  if (t && t.closest && t.closest('a, button, .hero-copy, .hero-head, .hero-note, .thermo-read')) return;
  const p = canvasPoint(e);
  if (p.x < 0 || p.y < 0 || p.x > stage.width || p.y > stage.height) return;
  cancelReturn();
  kbd = false;
  if (e.pointerType === 'touch') {
    presenceTarget = 1;
    setTarget(p.x, p.y - TOUCH_LIFT);
    clearTouch();
    touch = { id: e.pointerId, cx: e.clientX, cy: e.clientY, timer: 0, fired: false };
    touch.timer = setTimeout(() => {
      if (!touch) return;
      touch.timer = 0;
      touch.fired = true;
      startReveal();
    }, LONG_PRESS_MS);
    if (stage) stage.invalidate();
    return;
  }
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (e.pointerType === 'pen' && e.button !== 0) return;
  presenceTarget = 1;
  setTarget(p.x, p.y);
  startReveal();
}

function onPointerUp(e) {
  if (!stage.ready) return;
  if (e.pointerType === 'touch') {
    if (touch) cancelTouch();
    else if (revealTarget) endReveal();
    return;
  }
  if (e.pointerType === 'mouse' || e.pointerType === 'pen') endReveal();
}

function onPointerLeave(e) {
  if (!stage.ready || !inited) return;
  if (e.pointerType === 'touch') return;
  scheduleReturn();
}

let lastLive = 0;
function liveSay(text) {
  if (!liveEl || !text) return;
  const now = performance.now();
  if (now - lastLive < 700) return;
  lastLive = now;
  liveEl.textContent = text;
}

canvas.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.code === 'Space' || e.key === 'Spacebar') {
    e.preventDefault();
    if (!stage.ready || !inited) return;
    if (!e.repeat) startReveal();
    return;
  }
  const dx = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  const dy = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  if (!dx && !dy) return;
  e.preventDefault();
  if (!stage.ready || !inited) return;
  cancelReturn();
  kbd = true;
  if (mode !== 'follow') { target.x = pos.x; target.y = pos.y; }
  target.x = clamp(target.x + dx * KEY_STEP, 0, stage.width);
  target.y = clamp(target.y + dy * KEY_STEP, 0, stage.height);
  if (mode !== 'follow') { mode = 'follow'; returnT = 1; }
  if (isReduced()) { pos.x = target.x; pos.y = target.y; }
  presenceTarget = 1;
  if (stage) stage.invalidate();
});
canvas.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.code === 'Space' || e.key === 'Spacebar') {
    e.preventDefault();
    endReveal();
    liveSay('Линза');
    return;
  }
  if (e.key && e.key.indexOf('Arrow') === 0 && lastValText && lastZoneText) {
    liveSay(`${lastValText}, ${lastZoneText}`);
  }
});
canvas.addEventListener('blur', () => {
  if (kbd) { kbd = false; scheduleReturn(); }
});

hero.addEventListener('pointermove', onPointerMove, { passive: true });
hero.addEventListener('pointerdown', onPointerDown, { passive: true });
hero.addEventListener('pointerleave', onPointerLeave, { passive: true });
hero.addEventListener('pointercancel', () => cancelTouch(), { passive: true });
window.addEventListener('pointerup', onPointerUp, { passive: true });
window.addEventListener('pointercancel', onPointerUp, { passive: true });
window.addEventListener('blur', () => { endReveal(); cancelTouch(); });
if (REDUCED.addEventListener) {
  REDUCED.addEventListener('change', () => {
    if (!inited) return;
    if (isReduced()) {
      cancelReturn();
      const p = anchorPx(REST);
      pos.x = p.x; pos.y = p.y; target.x = p.x; target.y = p.y;
      mode = 'rest'; presence = 1; presenceTarget = 1; reveal = 0; revealTarget = 0;
    } else if (mode === 'rest') {
      const wp = walkPoint(performance.now());
      pos.x = wp.x; pos.y = wp.y; target.x = wp.x; target.y = wp.y; mode = 'walk';
    }
    if (stage) stage.invalidate();
  });
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && hiddenBoot) instantShow = true;
});

var stage = createStage({
  canvas,
  textures: { lit: 'lit', dark: 'dark', heat: 'heat', depth: 'depth' },
  uniforms: { uLens, uRev, uDpr },
  fragment: FRAGMENT,
  onFrame,
  onResize,
});

// Телефон: короткая подсказка в одну строку (до 30 знаков), не поверх дома.
const HINT_MOBILE = 'Ведите по дому, зажмите экран';
const hintEl = document.querySelector('.hero-hint');
if (stage.isMobile && hintEl) hintEl.textContent = HINT_MOBILE;

const msuf = stage.isMobile ? '-m' : '';
Promise.all([loadMap(`assets/img/heat${msuf}.png`), loadMap(`assets/img/depth${msuf}.png`)]).then(([h, d]) => {
  maps.heat = h; maps.depth = d;
  if (stage && stage.ready) stage.invalidate();
});
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    readW = readEl.offsetWidth || readW;
    readH = readEl.offsetHeight || readH;
    refreshUiRects();
    if (stage && stage.ready) stage.invalidate();
  });
}
refreshUiRects();

function snapshot() {
  return {
    ready: stage.ready,
    fallback: stage.fallback,
    frames: stage.frames,
    isMobile: stage.isMobile,
    reducedMotion: REDUCED.matches,
    engaged,
    mode,
    revealing: revealTarget === 1,
    reveal,
    presence,
    lens: { x: pos.x, y: pos.y, targetX: target.x, targetY: target.y, r: lensRadius(), screenR: lastRcss },
    temp: { value: tempDisp, target: tempTarget, zone: shownZone, zoneAt: zoneNow, text: lastValText },
    keyboard: { focused: document.activeElement === canvas, driving: kbd },
    maps: { heat: !!maps.heat, depth: !!maps.depth },
  };
}

window.__stage = {
  get frames() { return stage.frames; },
  get state() { return snapshot(); },
  get engine() { return stage; },
};
