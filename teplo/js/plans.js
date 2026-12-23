// plans.js - секции «Три планировки на выбор» (.plans) и «Осталось включить свет» (.light).
// План: SVG в пиксельных координатах (1 юнит = 1 CSS px), общий масштаб по дому c (16x11 м),
// дом прижат к левому нижнему углу области. Переход между домами 700 мс: комнаты, стены,
// двери и окна интерполируются по ключам; новые комнаты растут из стены; прерывается
// новым нажатием без скачка. rAF крутится только пока идёт переход или вспышка.
// Цена: (площадь * ставка + периметр*3 * мм/1000 * 9000), округление до 10 000.

const SVGNS = 'http://www.w3.org/2000/svg';
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
const MQ_M = window.matchMedia('(max-width: 759.98px)');

const T_STRUCT = 0.17;   // несущая часть наружной стены, м
const T_IN = 0.12;       // внутренние перегородки, м
const T_MAX = 0.5;       // запас под самую толстую стену (0.17 + 0.30)
const BASE_W = 16;       // дом c по ширине, м (общий масштаб всех трёх)
const BASE_H = 11;       // дом c по высоте, м
const WALL_H = 3;        // высота стен, м
const INSUL_RATE = 9000; // ₽ за м³ утеплителя
const PLAN_RATE = { wood: 85000, brick: 98000 };
const MAT_NAME = { wood: 'дерево', brick: 'кирпич' };
const TERM = { a: 5, b: 6, c: 7 };
const MORPH_MS = 700;

// Исходные данные в координатах сверху вниз (x, y - верхний левый угол комнаты).
// Стены: [ключ, 'h'|'v', линия, от, до]. Двери: [ключ, стена|'entry', от, до, петля, сторона, створка].
// Окна: [ключ, сторона, от, до] вдоль стороны.
const RAW = {
  a: {
    w: 12, h: 8,
    rooms: [
      ['kitchen', 'Кухня-гостиная', 0, 0, 7, 5],
      ['bed1', 'Спальня', 7, 0, 5, 4],
      ['bed2', 'Спальня', 7, 4, 5, 4],
      ['hall', 'Прихожая', 0, 5, 4, 3],
      ['bath', 'Ванная', 4, 5, 3, 3],
    ],
    walls: [
      ['h-k', 'h', 5, 0, 7],
      ['h-b1', 'h', 4, 7, 12],
      ['v-k', 'v', 7, 0, 8],
      ['v-hb', 'v', 4, 5, 8],
    ],
    doors: [
      ['entry', 'entry', 0.1, 1.0, 'a', -1, true],
      ['d-hk', 'h-k', 2.6, 3.5, 'a', -1, true],
      ['d-kb1', 'v-k', 2.4, 3.3, 'a', 1, true],
      ['d-kb2', 'v-k', 4.07, 4.92, 'b', 1, true],
      ['d-hb', 'v-hb', 7.0, 7.8, 'a', 1, true],
    ],
    windows: [
      ['top0', 'top', 1.5, 4.5], ['top1', 'top', 8.5, 10.5],
      ['right0', 'right', 1.0, 2.5], ['right1', 'right', 5.5, 7.0],
      ['bottom0', 'bottom', 8.0, 10.5], ['left0', 'left', 1.0, 3.5],
    ],
  },
  b: {
    w: 14, h: 10,
    rooms: [
      ['kitchen', 'Кухня-гостиная', 0, 0, 8, 6],
      ['bed1', 'Спальня', 8, 0, 6, 2.5],
      ['bed2', 'Спальня', 8, 2.5, 6, 2.5],
      ['bed3', 'Спальня', 8, 5, 6, 5],
      ['hall', 'Прихожая', 0, 6, 3, 4],
      ['cab', 'Кабинет', 3, 6, 3, 4],
      ['bath', 'Ванная', 6, 6, 2, 4],
    ],
    walls: [
      ['h-k', 'h', 6, 0, 8],
      ['h-b1', 'h', 2.5, 8, 14],
      ['h-s23', 'h', 5, 8, 14],
      ['v-hc', 'v', 3, 6, 10],
      ['v-cb', 'v', 6, 6, 10],
      ['v-k', 'v', 8, 0, 10],
    ],
    doors: [
      ['entry', 'entry', 0.7, 1.6, 'a', -1, true],
      ['d-hk', 'h-k', 1.6, 2.5, 'a', -1, true],
      ['d-hcab', 'v-hc', 6.3, 7.1, 'a', 1, true],
      ['d-cb', 'h-k', 6.6, 7.4, 'a', 1, true],
      ['d-kb1', 'v-k', 0.8, 1.7, 'a', 1, true],
      ['d-kb2', 'v-k', 3.3, 4.2, 'a', 1, true],
      ['d-s23', 'v-k', 5.08, 5.92, 'a', 1, true],
    ],
    windows: [
      ['top0', 'top', 2.0, 6.0], ['top1', 'top', 9.5, 12.5],
      ['right0', 'right', 0.6, 1.9], ['right1', 'right', 3.1, 4.4], ['right2', 'right', 6.5, 8.5],
      ['bottom0', 'bottom', 10.0, 13.0], ['bottom1', 'bottom', 6.5, 7.5],
      ['left0', 'left', 1.5, 4.5],
    ],
  },
  c: {
    w: 16, h: 11,
    rooms: [
      ['kitchen', 'Кухня-гостиная', 0, 0, 9, 6],
      ['bed1', 'Спальня', 9, 0, 7, 2.5],
      ['bed2', 'Спальня', 9, 2.5, 7, 2.5],
      ['bed3', 'Спальня', 9, 5, 5, 6],
      ['ward', 'Гардероб', 14, 5, 2, 6],
      ['hall', 'Прихожая', 0, 6, 4, 5],
      ['cab', 'Кабинет', 4, 6, 3, 5],
      ['bath', 'Ванная', 7, 6, 2, 5],
    ],
    walls: [
      ['h-k', 'h', 6, 0, 9],
      ['h-b1', 'h', 2.5, 9, 16],
      ['h-s23', 'h', 5, 9, 16],
      ['v-hc', 'v', 4, 6, 11],
      ['v-cb', 'v', 7, 6, 11],
      ['v-k', 'v', 9, 0, 11],
      ['v-w', 'v', 14, 5, 11],
    ],
    doors: [
      ['entry', 'entry', 2.9, 3.8, 'a', -1, true],
      ['d-hk', 'h-k', 2.5, 3.4, 'a', -1, true],
      ['d-hcab', 'v-hc', 6.3, 7.1, 'a', 1, true],
      ['d-cb', 'h-k', 7.6, 8.4, 'a', 1, true],
      ['d-kb1', 'v-k', 0.8, 1.7, 'a', 1, true],
      ['d-kb2', 'v-k', 3.3, 4.2, 'a', 1, true],
      ['d-s23', 'v-k', 5.08, 5.92, 'a', 1, true],
      ['d-ward', 'v-w', 7.5, 8.7, 'a', 1, false],
    ],
    windows: [
      ['top0', 'top', 2.0, 7.0], ['top1', 'top', 10.5, 14.5],
      ['right0', 'right', 0.6, 1.9], ['right1', 'right', 3.1, 4.4], ['right2', 'right', 7.5, 8.5],
      ['bottom0', 'bottom', 10.0, 13.0], ['bottom1', 'bottom', 7.5, 8.5],
      ['left0', 'left', 1.5, 5.0],
    ],
  },
};

// Новые комнаты и перегородки вырастают из стены: сторона в нормированных осях
// ('left' - x на месте, растёт ширина; 'top' - верх на месте, растёт высота вниз).
const ROOM_GROW = { cab: 'left', bed3: 'left', ward: 'left' };
const WALL_GROW = { 'h-s23': 'a', 'v-hc': 'b', 'v-cb': 'b', 'v-w': 'b', 'v-hb': 'b' };
const INTRO_ORDER = {
  a: ['hall', 'kitchen', 'bath', 'bed1', 'bed2'],
  b: ['hall', 'kitchen', 'cab', 'bath', 'bed1', 'bed2', 'bed3'],
  c: ['hall', 'kitchen', 'cab', 'bath', 'bed1', 'bed2', 'bed3', 'ward'],
};

// Нормировка: y снизу (yb), чтобы нижние комнаты оставались на месте при росте дома.
function normPlan(key) {
  const r = RAW[key], H = r.h;
  const rooms = {};
  for (const [k, name, x, y, w, h] of r.rooms) {
    rooms[k] = { name, x, yb: H - y - h, w, h, area: Math.round(w * h * 100) / 100 };
  }
  const walls = {};
  for (const [k, o, at, a, b] of r.walls) {
    if (o === 'h') walls[k] = { o, at: H - at, a, b };
    else walls[k] = { o, at, a: H - b, b: H - a };
  }
  const doors = {};
  for (const [k, wall, a, b, hinge, swing, leaf] of r.doors) {
    const wallDef = r.walls.find((s) => s[0] === wall);
    const isV = !!(wallDef && wallDef[1] === 'v');
    if (isV) doors[k] = { key: k, wall, a: H - b, b: H - a, hinge: hinge === 'a' ? 'b' : 'a', swing, leaf };
    else doors[k] = { key: k, wall, a, b, hinge, swing, leaf };
  }
  const windows = {};
  for (const [k, side, a, b] of r.windows) {
    if (side === 'left' || side === 'right') windows[k] = { side, a: H - b, b: H - a };
    else windows[k] = { side, a, b };
  }
  return { key, w: r.w, h: r.h, term: TERM[key], rooms, walls, doors, windows };
}
const NORM = { a: normPlan('a'), b: normPlan('b'), c: normPlan('c') };

// ---------- общий rAF-цикл: крутится только пока есть переход ----------
const tickers = new Set();
let rafId = 0;
function tick(now) {
  rafId = 0;
  for (const fn of Array.from(tickers)) {
    let alive = false;
    try { alive = !!fn(now); } catch (err) { alive = false; }
    if (!alive) tickers.delete(fn);
  }
  if (tickers.size && !rafId) rafId = requestAnimationFrame(tick);
}
function startTicker() {
  tickers.add(tickPlan);
  if (!rafId) rafId = requestAnimationFrame(tick);
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function staticState(key) {
  const n = NORM[key];
  const rooms = {};
  for (const k in n.rooms) {
    const r = n.rooms[k];
    rooms[k] = { x: r.x, yb: r.yb, w: r.w, h: r.h };
  }
  const walls = {};
  for (const k in n.walls) walls[k] = { ...n.walls[k] };
  const doors = {};
  for (const k in n.doors) doors[k] = { ...n.doors[k], alpha: 1 };
  const windows = {};
  for (const k in n.windows) windows[k] = { ...n.windows[k], alpha: 1 };
  return { planW: n.w, planH: n.h, rooms, walls, doors, windows };
}

function collapseRoom(r, side) {
  if (side === 'top') return { x: r.x, yb: r.yb + r.h, w: r.w, h: 0 };
  return { x: r.x, yb: r.yb, w: 0, h: r.h };
}
function collapseWall(w, side) {
  return side === 'b' ? { ...w, a: w.b, b: w.b } : { ...w, a: w.a, b: w.a };
}
function mixRect(a, b, t) {
  return { x: lerp(a.x, b.x, t), yb: lerp(a.yb, b.yb, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) };
}

// Смешивает текущее показанное состояние (from) с целевым планом (to) за долю t.
function mixState(from, to, t) {
  const st = {
    planW: lerp(from.planW, to.w, t),
    planH: lerp(from.planH, to.h, t),
    rooms: {}, walls: {}, doors: {}, windows: {},
  };
  for (const k in from.rooms) {
    const a = from.rooms[k];
    const b = to.rooms[k];
    if (b) st.rooms[k] = mixRect(a, b, t);
    else st.rooms[k] = mixRect(a, collapseRoom(a, ROOM_GROW[k] || 'left'), t);
  }
  for (const k in to.rooms) {
    if (st.rooms[k]) continue;
    const b = to.rooms[k];
    st.rooms[k] = mixRect(collapseRoom(b, ROOM_GROW[k] || 'left'), b, t);
  }
  for (const k in from.walls) {
    const a = from.walls[k];
    const b = to.walls[k];
    if (b) st.walls[k] = { o: b.o, at: lerp(a.at, b.at, t), a: lerp(a.a, b.a, t), b: lerp(a.b, b.b, t) };
    else {
      const e = collapseWall(a, WALL_GROW[k] || 'a');
      st.walls[k] = { o: a.o, at: a.at, a: lerp(a.a, e.a, t), b: lerp(a.b, e.b, t) };
    }
  }
  for (const k in to.walls) {
    if (st.walls[k]) continue;
    const b = to.walls[k];
    const s = collapseWall(b, WALL_GROW[k] || 'a');
    st.walls[k] = { o: b.o, at: b.at, a: lerp(s.a, b.a, t), b: lerp(s.b, b.b, t) };
  }
  for (const k in from.doors) {
    const a = from.doors[k];
    const b = to.doors[k];
    const aa = a.alpha === undefined ? 1 : a.alpha;
    if (b) {
      st.doors[k] = { ...b, a: lerp(a.a, b.a, t), b: lerp(a.b, b.b, t), alpha: lerp(aa, 1, t) };
    } else {
      const c = (a.a + a.b) / 2;
      st.doors[k] = { ...a, a: lerp(a.a, c, t), b: lerp(a.b, c, t), alpha: aa * (1 - t) };
    }
  }
  for (const k in to.doors) {
    if (st.doors[k]) continue;
    const b = to.doors[k];
    const c = (b.a + b.b) / 2;
    st.doors[k] = { ...b, a: lerp(c, b.a, t), b: lerp(c, b.b, t), alpha: t };
  }
  for (const k in from.windows) {
    const a = from.windows[k];
    const b = to.windows[k];
    const aa = a.alpha === undefined ? 1 : a.alpha;
    if (b) {
      st.windows[k] = { ...b, a: lerp(a.a, b.a, t), b: lerp(a.b, b.b, t), alpha: lerp(aa, 1, t) };
    } else {
      const c = (a.a + a.b) / 2;
      st.windows[k] = { ...a, a: lerp(a.a, c, t), b: lerp(a.b, c, t), alpha: aa * (1 - t) };
    }
  }
  for (const k in to.windows) {
    if (st.windows[k]) continue;
    const b = to.windows[k];
    const c = (b.a + b.b) / 2;
    st.windows[k] = { ...b, a: lerp(c, b.a, t), b: lerp(c, b.b, t), alpha: t };
  }
  return st;
}

// ---------- план: состояние, DOM, отрисовка ----------
const drawEl = document.getElementById('plans-draw');
const INFO = {};
for (const key of ['a', 'b', 'c']) {
  for (const k in NORM[key].rooms) if (!INFO[k]) INFO[k] = { name: NORM[key].rooms[k].name };
}

const svg = document.createElementNS(SVGNS, 'svg');
svg.setAttribute('class', 'plan');
svg.setAttribute('focusable', 'false');
svg.innerHTML =
  '<defs><radialGradient id="plan-glow" cx="50%" cy="50%" r="62%">' +
  '<stop offset="0" stop-color="#f2b45c" stop-opacity=".26"/>' +
  '<stop offset=".5" stop-color="#f2b45c" stop-opacity=".17"/>' +
  '<stop offset="1" stop-color="#f2b45c" stop-opacity="0"/>' +
  '</radialGradient></defs>' +
  '<g class="plan-rooms"></g>' +
  '<g class="plan-walls"><path class="wall-out"/><path class="wall-ins"/><path class="wall-in"/></g>' +
  '<g class="plan-windows"></g>' +
  '<g class="plan-doors"></g>' +
  '<g class="plan-labels"></g>' +
  '<path class="plan-outline"/>';
const gRooms = svg.querySelector('.plan-rooms');
const gWin = svg.querySelector('.plan-windows');
const gDoors = svg.querySelector('.plan-doors');
const gLabels = svg.querySelector('.plan-labels');
const wallOut = svg.querySelector('.wall-out');
const wallIns = svg.querySelector('.wall-ins');
const wallIn = svg.querySelector('.wall-in');
const outlinePath = svg.querySelector('.plan-outline');

const P = {
  W: 0, H: 0, S: 1, ox: 0, baseY: 0,
  planKey: 'b',
  info: NORM.b.rooms, prevInfo: NORM.b.rooms,
  cur: null,
  morph: null,
  mmTween: null,
  T: T_STRUCT + 0.2, ins: 0.2, mm: 200, manual: false,
  intro: null, introDone: false,
  reduced: REDUCED.matches,
  tapKey: null,
  capEl: null,
  fit: {},
};
const dom = { rooms: {}, win: {}, doors: {} };

function roomInfoFor(k) {
  return P.info[k] || P.prevInfo[k] || INFO[k];
}

const f2 = (v) => Math.round(v * 100) / 100;
const fmtArea = (a) => String(Math.round(a * 100) / 100).replace('.', ',');

function setLit(k, on, keep) {
  const d = dom.rooms[k];
  if (!d) return;
  d.g.classList.toggle('is-lit', !!on);
  if (keep) P.tapKey = on ? k : (P.tapKey === k ? null : P.tapKey);
}

function setCaption(k) {
  if (!P.capEl) return;
  if (!k) { P.capEl.textContent = ''; return; }
  const r = P.info[k] || INFO[k];
  const area = P.cur && P.cur.rooms[k] ? Math.round((P.cur.rooms[k].w * P.cur.rooms[k].h) * 100) / 100 : r.area;
  P.capEl.textContent = r.name + ', ' + fmtArea(area) + ' м²';
}

function clearLit() {
  for (const k in dom.rooms) dom.rooms[k].g.classList.remove('is-lit');
  P.tapKey = null;
  setCaption(null);
}

function onRoomTap(k) {
  if (!dom.rooms[k]) return;
  if (P.tapKey && P.tapKey !== k && dom.rooms[P.tapKey]) dom.rooms[P.tapKey].g.classList.remove('is-lit');
  P.tapKey = k;
  dom.rooms[k].g.classList.add('is-lit');
  setCaption(k);
}

function ensureRoom(k) {
  if (dom.rooms[k]) return dom.rooms[k];
  const inf = roomInfoFor(k);
  const g = document.createElementNS(SVGNS, 'g');
  g.setAttribute('class', 'room');
  g.setAttribute('data-key', k);
  g.setAttribute('tabindex', '0');
  g.setAttribute('role', 'img');
  g.setAttribute('aria-label', inf.name + ', ' + fmtArea(inf.area) + ' м²');
  const floor = document.createElementNS(SVGNS, 'rect');
  floor.setAttribute('class', 'room-floor');
  const glow = document.createElementNS(SVGNS, 'rect');
  glow.setAttribute('class', 'room-glow');
  g.append(floor, glow);
  gRooms.appendChild(g);
  const lg = document.createElementNS(SVGNS, 'g');
  lg.setAttribute('class', 'room-label');
  lg.setAttribute('data-key', k);
  lg.setAttribute('aria-hidden', 'true');
  const name = document.createElementNS(SVGNS, 'text');
  name.setAttribute('class', 'room-name');
  name.textContent = inf.name;
  const area = document.createElementNS(SVGNS, 'text');
  area.setAttribute('class', 'room-area');
  area.textContent = fmtArea(inf.area) + ' м²';
  lg.append(name, area);
  gLabels.appendChild(lg);
  const d = { g, floor, glow, lg, name, area };
  dom.rooms[k] = d;
  g.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !P.morph) setLit(k, true, false); });
  g.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && P.tapKey !== k) setLit(k, false, false); });
  g.addEventListener('pointerdown', () => { if (!P.morph) onRoomTap(k); });
  g.addEventListener('focus', () => { if (!P.morph) setLit(k, true, false); });
  g.addEventListener('blur', () => { if (P.tapKey !== k) setLit(k, false, false); });
  return d;
}

function ensureWin(k) {
  if (dom.win[k]) return dom.win[k];
  const el = document.createElementNS(SVGNS, 'path');
  el.setAttribute('class', 'win');
  gWin.appendChild(el);
  dom.win[k] = el;
  return el;
}

function ensureDoor(k) {
  if (dom.doors[k]) return dom.doors[k];
  const g = document.createElementNS(SVGNS, 'g');
  g.setAttribute('class', 'door-g');
  const leaf = document.createElementNS(SVGNS, 'path');
  leaf.setAttribute('class', 'door');
  const arc = document.createElementNS(SVGNS, 'path');
  arc.setAttribute('class', 'door-arc');
  g.append(leaf, arc);
  gDoors.appendChild(g);
  const d = { g, leaf, arc };
  dom.doors[k] = d;
  return d;
}

function wallRuns(lo, hi, gs) {
  const cl = gs
    .map(([a, b]) => [Math.max(lo, Math.min(hi, a)), Math.max(lo, Math.min(hi, b))])
    .filter(([a, b]) => b - a > 0.001)
    .sort((p, q) => p[0] - q[0]);
  const res = [];
  let cur = lo;
  for (const [a, b] of cl) {
    if (a > cur + 0.001) res.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (hi > cur + 0.001) res.push([cur, hi]);
  return res;
}

function drawWalls(st, X, Y, D) {
  const outFg = [], outIns = [], inner = [];
  const T = Math.max(T_STRUCT, P.T);
  const ins = Math.max(0, T - T_STRUCT);
  const gaps = { top: [], bottom: [], left: [], right: [] };
  for (const k in st.windows) {
    const w = st.windows[k];
    if ((w.alpha === undefined ? 1 : w.alpha) < 0.03) continue;
    gaps[w.side].push([Math.min(w.a, w.b), Math.max(w.a, w.b)]);
  }
  for (const k in st.doors) {
    const d = st.doors[k];
    if (d.wall === 'entry' && (d.alpha === undefined ? 1 : d.alpha) > 0.03) {
      gaps.bottom.push([Math.min(d.a, d.b), Math.max(d.a, d.b)]);
    }
  }
  const addRect = (arr, x0, y0, x1, y1) => {
    if (x1 - x0 < 0.05 || y1 - y0 < 0.05) return;
    arr.push('M' + f2(x0) + ' ' + f2(y0) + 'H' + f2(x1) + 'V' + f2(y1) + 'H' + f2(x0) + 'Z');
  };
  const w0 = st.planW, h0 = st.planH;
  // Наружные стены: 0.17 м у кромки дома текстом, утеплитель наружу полосой акцента.
  for (const [u0, u1] of wallRuns(0, w0, gaps.bottom)) {
    const y = Y(0);
    addRect(outFg, X(u0), y, X(u1), y + D(T_STRUCT));
    if (ins > 0.001) addRect(outIns, X(u0), y + D(T_STRUCT), X(u1), y + D(T));
  }
  for (const [u0, u1] of wallRuns(0, w0, gaps.top)) {
    const y = Y(h0);
    addRect(outFg, X(u0), y - D(T_STRUCT), X(u1), y);
    if (ins > 0.001) addRect(outIns, X(u0), y - D(T), X(u1), y - D(T_STRUCT));
  }
  for (const [u0, u1] of wallRuns(0, h0, gaps.left)) {
    const x = X(0);
    addRect(outFg, x - D(T_STRUCT), Y(u1), x, Y(u0));
    if (ins > 0.001) addRect(outIns, x - D(T), Y(u1), x - D(T_STRUCT), Y(u0));
  }
  for (const [u0, u1] of wallRuns(0, h0, gaps.right)) {
    const x = X(w0);
    addRect(outFg, x, Y(u1), x + D(T_STRUCT), Y(u0));
    if (ins > 0.001) addRect(outIns, x + D(T_STRUCT), Y(u1), x + D(T), Y(u0));
  }
  // Внутренние перегородки 0.12 м по центру границы, с проёмами под двери.
  for (const k in st.walls) {
    const wl = st.walls[k];
    const lo = Math.min(wl.a, wl.b), hi = Math.max(wl.a, wl.b);
    if (hi - lo < 0.01) continue;
    const gs = [];
    for (const dk in st.doors) {
      const d = st.doors[dk];
      if (d.wall !== k) continue;
      const a = Math.min(d.a, d.b), b = Math.max(d.a, d.b);
      if (b - a > 0.005) gs.push([a, b]);
    }
    for (const [u0, u1] of wallRuns(lo, hi, gs)) {
      if (wl.o === 'h') {
        const yc = Y(wl.at);
        addRect(inner, X(u0), yc - D(T_IN / 2), X(u1), yc + D(T_IN / 2));
      } else {
        const xc = X(wl.at);
        addRect(inner, xc - D(T_IN / 2), Y(u1), xc + D(T_IN / 2), Y(u0));
      }
    }
  }
  wallOut.setAttribute('d', outFg.join(''));
  wallIns.setAttribute('d', outIns.join(''));
  wallIn.setAttribute('d', inner.join(''));
}

function drawWindows(st, X, Y, D) {
  const T = Math.max(T_STRUCT, P.T);
  const w0 = st.planW, h0 = st.planH;
  const d1 = 0.035, d2 = Math.max(d1 + 0.03, T - 0.035);
  for (const k in dom.win) if (!st.windows[k]) dom.win[k].style.display = 'none';
  for (const k in st.windows) {
    const w = st.windows[k];
    const el = ensureWin(k);
    const a = w.alpha === undefined ? 1 : w.alpha;
    if (a < 0.03 || Math.abs(w.a - w.b) < 0.02) { el.style.opacity = '0'; el.style.display = ''; continue; }
    el.style.display = '';
    const u0 = Math.min(w.a, w.b), u1 = Math.max(w.a, w.b);
    let p = '';
    if (w.side === 'bottom') {
      const y1 = f2(Y(0) + D(d1)), y2 = f2(Y(0) + D(d2)), xa = f2(X(u0)), xb = f2(X(u1));
      p = 'M' + xa + ' ' + y1 + 'H' + xb + 'M' + xa + ' ' + y2 + 'H' + xb + 'M' + xa + ' ' + y1 + 'V' + y2 + 'M' + xb + ' ' + y1 + 'V' + y2;
    } else if (w.side === 'top') {
      const y1 = f2(Y(h0) - D(d1)), y2 = f2(Y(h0) - D(d2)), xa = f2(X(u0)), xb = f2(X(u1));
      p = 'M' + xa + ' ' + y1 + 'H' + xb + 'M' + xa + ' ' + y2 + 'H' + xb + 'M' + xa + ' ' + y1 + 'V' + y2 + 'M' + xb + ' ' + y1 + 'V' + y2;
    } else if (w.side === 'left') {
      const x1 = f2(X(0) - D(d1)), x2 = f2(X(0) - D(d2)), ya = f2(Y(u1)), yb = f2(Y(u0));
      p = 'M' + x1 + ' ' + ya + 'V' + yb + 'M' + x2 + ' ' + ya + 'V' + yb + 'M' + x1 + ' ' + ya + 'H' + x2 + 'M' + x1 + ' ' + yb + 'H' + x2;
    } else {
      const x1 = f2(X(w0) + D(d1)), x2 = f2(X(w0) + D(d2)), ya = f2(Y(u1)), yb = f2(Y(u0));
      p = 'M' + x1 + ' ' + ya + 'V' + yb + 'M' + x2 + ' ' + ya + 'V' + yb + 'M' + x1 + ' ' + ya + 'H' + x2 + 'M' + x1 + ' ' + yb + 'H' + x2;
    }
    el.setAttribute('d', p);
    el.style.opacity = a.toFixed(3);
  }
}

function drawDoors(st, X, Y, D) {
  for (const k in dom.doors) {
    const d = st.doors[k];
    if (!d) dom.doors[k].g.style.display = 'none';
  }
  for (const k in st.doors) {
    const d = st.doors[k];
    const el = ensureDoor(k);
    const a = d.alpha === undefined ? 1 : d.alpha;
    if (!d.leaf || a < 0.03) { el.g.style.display = 'none'; continue; }
    let o = 'h', at = 0;
    if (d.wall !== 'entry') {
      const wl = st.walls[d.wall];
      if (!wl) { el.g.style.display = 'none'; continue; }
      o = wl.o; at = wl.at;
    }
    const len = Math.abs(d.b - d.a);
    if (len < 0.04) { el.g.style.display = 'none'; continue; }
    const hingeAt = d.hinge === 'a' ? Math.min(d.a, d.b) : Math.max(d.a, d.b);
    const otherAt = d.hinge === 'a' ? Math.max(d.a, d.b) : Math.min(d.a, d.b);
    let hx, hy, px, py, tx, ty;
    if (o === 'h') {
      hy = Y(at); py = hy;
      hx = X(hingeAt); px = X(otherAt);
      tx = hx; ty = hy + d.swing * D(len);
    } else {
      hx = X(at); px = hx;
      hy = Y(hingeAt); py = Y(otherAt);
      ty = hy; tx = hx + d.swing * D(len);
    }
    const ux = px - hx, uy = py - hy, vx = tx - hx, vy = ty - hy;
    const sweep = ux * vy - uy * vx > 0 ? 1 : 0;
    const r = f2(D(len));
    el.leaf.setAttribute('d', 'M' + f2(hx) + ' ' + f2(hy) + 'L' + f2(tx) + ' ' + f2(ty));
    el.arc.setAttribute('d', 'M' + f2(px) + ' ' + f2(py) + 'A' + r + ' ' + r + ' 0 0 ' + sweep + ' ' + f2(tx) + ' ' + f2(ty));
    el.g.style.display = '';
    el.g.style.opacity = a.toFixed(3);
  }
}

function render(st) {
  if (!P.W) return;
  P.cur = st;
  const X = (x) => P.ox + x * P.S;
  const Y = (yb) => P.baseY - yb * P.S;
  const D = (m) => m * P.S;
  for (const k in st.rooms) ensureRoom(k);
  for (const k in dom.rooms) {
    const d = dom.rooms[k], r = st.rooms[k];
    if (!r) { d.g.style.display = 'none'; d.lg.style.display = 'none'; continue; }
    d.g.style.display = ''; d.lg.style.display = '';
    const x = f2(X(r.x)), y = f2(Y(r.yb + r.h));
    const w = f2(Math.max(0, D(r.w))), h = f2(Math.max(0, D(r.h)));
    for (const rc of [d.floor, d.glow]) {
      rc.setAttribute('x', x); rc.setAttribute('y', y);
      rc.setAttribute('width', w); rc.setAttribute('height', h);
    }
  }
  drawWalls(st, X, Y, D);
  drawWindows(st, X, Y, D);
  drawDoors(st, X, Y, D);
  P.shown = st;
}

// Зоны дуг дверей в пикселях: квадрат от проёма в сторону открывания (чтобы сдвинуть подписи).
function doorKeepouts(st, X, Y) {
  const list = [];
  for (const k in st.doors) {
    const d = st.doors[k];
    if (!d.leaf) continue;
    const al = d.alpha === undefined ? 1 : d.alpha;
    if (al < 0.5) continue;
    let o = 'h', at = 0;
    if (d.wall !== 'entry') {
      const wl = st.walls[d.wall];
      if (!wl) continue;
      o = wl.o; at = wl.at;
    }
    const len = Math.abs(d.b - d.a);
    if (len < 0.05) continue;
    const g0 = Math.min(d.a, d.b), g1 = Math.max(d.a, d.b), L = len * P.S;
    if (o === 'h') {
      const yw = Y(at);
      list.push({ x0: X(g0), y0: Math.min(yw, yw + d.swing * L), x1: X(g1), y1: Math.max(yw, yw + d.swing * L) });
    } else {
      const xw = X(at);
      list.push({ x0: Math.min(xw, xw + d.swing * L), y0: Y(g1), x1: Math.max(xw, xw + d.swing * L), y1: Y(g0) });
    }
  }
  return list;
}

// Подписи комнат: название и площадь 15px, в узкой комнате две строки; не мельче 11px.
// Подпись сдвигается от дуг дверей; если имя не влезает - остаётся площадь и строка под планом.
function fitLabels() {
  const st = P.cur;
  if (!st || !P.W) return;
  P.fit = {};
  const S = P.S;
  const X = (x) => P.ox + x * S;
  const Y = (yb) => P.baseY - yb * S;
  const keepouts = doorKeepouts(st, X, Y);
  for (const k in st.rooms) {
    const r = st.rooms[k];
    const d = dom.rooms[k];
    if (!d) continue;
    const inf = P.info[k] || INFO[k];
    d.name.textContent = inf.name;
    d.area.textContent = fmtArea(inf.area) + ' м²';
    d.g.setAttribute('aria-label', inf.name + ', ' + fmtArea(inf.area) + ' м²');
    const roomL = X(r.x), roomR = X(r.x + r.w), roomT = Y(r.yb + r.h), roomB = Y(r.yb);
    const roomW = roomR - roomL, roomH = roomB - roomT;
    const availW = Math.max(0, roomW - 4);
    const availH = Math.max(0, roomH - 4);
    const MINF = 11, BASE = 15;
    d.name.style.display = '';
    d.name.setAttribute('font-size', BASE);
    let wn = d.name.getComputedTextLength();
    let nf = BASE, showName = true;
    if (availW <= 4) showName = false;
    else if (wn > availW) {
      nf = Math.max(MINF, Math.floor((BASE * availW / wn) * 10) / 10);
      d.name.setAttribute('font-size', nf);
      wn = d.name.getComputedTextLength();
      if (wn > availW + 0.5) showName = false;
    }
    d.area.setAttribute('font-size', BASE);
    let wa = d.area.getComputedTextLength();
    let af = BASE;
    if (availW > 4 && wa > availW) {
      af = Math.max(MINF, Math.floor((BASE * availW / wa) * 10) / 10);
      d.area.setAttribute('font-size', af);
      wa = d.area.getComputedTextLength();
    }
    if (!showName) d.name.style.display = 'none';
    const GAP = 2;
    const hN = nf * 1.27;
    const hA = af * 1.27;
    let total = (showName ? hN + GAP : 0) + hA;
    if (showName && total > availH) { showName = false; d.name.style.display = 'none'; total = hA; }
    const lw = (showName ? Math.max(wn, wa) : wa) + 1;
    const kos = keepouts.filter((ko) => {
      const kx = (ko.x0 + ko.x1) / 2, ky = (ko.y0 + ko.y1) / 2;
      return kx >= roomL - 1 && kx <= roomR + 1 && ky >= roomT - 1 && ky <= roomB + 1;
    });
    const cx0 = (roomL + roomR) / 2, cy0 = (roomT + roomB) / 2;
    const offs = [[0, 0]];
    for (let step = 3; step <= 48; step += 3) {
      offs.push([0, -step], [0, step], [-step, 0], [step, 0], [-step, -step], [step, -step], [-step, step], [step, step]);
    }
    let best = null;
    for (const [dx, dy] of offs) {
      const cx = cx0 + dx, cy = cy0 + dy;
      const x0 = cx - lw / 2, x1 = cx + lw / 2, y0 = cy - total / 2, y1 = cy + total / 2;
      const inside = x0 >= roomL + 1 && x1 <= roomR - 1 && y0 >= roomT + 1 && y1 <= roomB - 1;
      let pen = inside ? 0 : 1e6;
      for (const ko of kos) {
        const ox = Math.min(x1, ko.x1 + 2) - Math.max(x0, ko.x0 - 2);
        const oy = Math.min(y1, ko.y1 + 2) - Math.max(y0, ko.y0 - 2);
        if (ox > 0 && oy > 0) pen += ox * oy;
      }
      if (!best || pen < best.pen) best = { pen, cx, cy };
      if (pen === 0) break;
    }
    const cx = best.cx, cy = best.cy;
    const top = cy - total / 2;
    if (showName) {
      d.name.setAttribute('x', f2(cx));
      d.name.setAttribute('y', f2(top + nf));
    }
    const aTop = showName ? top + hN + GAP : top;
    d.area.setAttribute('x', f2(cx));
    d.area.setAttribute('y', f2(aTop + af));
    P.fit[k] = { showName, nf, af };
  }
}

const CAP_H = 24, MARGIN = 2, T_MOB = 0.25;

// Целевая раскладка плана: на 1440 общий масштаб по дому c, на 375 свой масштаб,
// каждый дом занимает всю ширину контента (кромка стены +/-0.25 м в запас).
function targetLayout(key) {
  const plan = NORM[key];
  if (MQ_M.matches && P.W >= 10) {
    const S = P.W / (plan.w + 2 * T_MOB);
    const H = Math.ceil((plan.h + 2 * T_MOB) * S + CAP_H + 2);
    return { S, ox: T_MOB * S, baseY: H - CAP_H - 2 - T_MOB * S, H };
  }
  return { S: P.S, ox: P.ox, baseY: P.baseY, H: P.H };
}

function layout() {
  if (!drawEl) return;
  if (P.morph) finishMorphNow();
  if (P.intro) endIntro();
  if (MQ_M.matches) {
    let box = drawEl.getBoundingClientRect();
    if (box.width < 10) return;
    const plan = NORM[P.planKey];
    const S = box.width / (plan.w + 2 * T_MOB);
    const needH = Math.ceil((plan.h + 2 * T_MOB) * S + CAP_H + 2);
    if (Math.abs(box.height - needH) > 0.6) {
      drawEl.style.height = needH + 'px';
      box = drawEl.getBoundingClientRect();
    }
    P.W = Math.round(box.width * 10) / 10;
    P.H = Math.round(box.height * 10) / 10;
    P.S = P.W / (plan.w + 2 * T_MOB);
    P.ox = T_MOB * P.S;
    P.baseY = P.H - CAP_H - 2 - T_MOB * P.S;
    render(P.cur);
    fitLabels();
    movePickLine();
    return;
  }
  drawEl.style.height = '';
  const box = drawEl.getBoundingClientRect();
  if (box.width < 10 || box.height < 10) return;
  P.W = Math.round(box.width * 10) / 10;
  P.H = Math.round(box.height * 10) / 10;
  const availW = P.W - MARGIN * 2;
  const availH = P.H - CAP_H - MARGIN;
  P.S = Math.min(availW / (BASE_W + 2 * T_MAX), availH / (BASE_H + 2 * T_MAX));
  P.ox = MARGIN + T_MAX * P.S;
  P.baseY = P.H - CAP_H - MARGIN - T_MAX * P.S;
  render(P.cur);
  fitLabels();
  movePickLine();
}

// ---------- переход 700 мс, первое появление, толщина стены ----------
function applyLayoutFor(key) {
  const lay = targetLayout(key);
  P.S = lay.S; P.ox = lay.ox; P.baseY = lay.baseY; P.H = lay.H;
}

function startMorphTo(key) {
  if (P.intro) endIntro();
  P.prevInfo = P.info;
  P.info = NORM[key].rooms;
  clearLit();
  if (P.reduced) {
    P.morph = null;
    if (MQ_M.matches) {
      const lay = targetLayout(key);
      if (drawEl && Math.abs(lay.H - P.H) > 0.6) drawEl.style.height = lay.H + 'px';
      applyLayoutFor(key);
    }
    P.cur = staticState(key);
    svg.classList.remove('is-morphing');
    render(P.cur);
    fitLabels();
    return;
  }
  const lay0 = { S: P.S, ox: P.ox, baseY: P.baseY, H: P.H };
  let lay1 = lay0;
  if (MQ_M.matches) {
    lay1 = targetLayout(key);
    if (drawEl && Math.abs(lay1.H - P.H) > 0.6) drawEl.style.height = lay1.H + 'px';
  }
  P.morph = { from: P.cur, t0: performance.now(), dur: MORPH_MS, lay0, lay1 };
  svg.classList.add('is-morphing');
  startTicker();
}

function finishMorphNow() {
  if (!P.morph) return;
  P.morph = null;
  P.cur = staticState(P.planKey);
  svg.classList.remove('is-morphing');
}

function finishMorph() {
  svg.classList.remove('is-morphing');
  fitLabels();
  if (P.introPending) { P.introPending = false; startIntro(); }
}

const INTRO_CONT = 0.42;
function armIntro() {
  if (P.introDone || P.reduced) return;
  if (P.morph) { P.introPending = true; return; }
  startIntro();
}
function startIntro() {
  if (P.introDone || P.reduced || !P.cur || !P.W) { P.introDone = true; return; }
  P.introDone = true;
  const st = P.cur;
  const T = Math.max(T_STRUCT, P.T);
  const x0 = P.ox - T * P.S, x1 = P.ox + (st.planW + T) * P.S;
  const y0 = P.baseY - (st.planH + T) * P.S, y1 = P.baseY + T * P.S;
  outlinePath.setAttribute('d', 'M' + f2(x0) + ' ' + f2(y0) + 'H' + f2(x1) + 'V' + f2(y1) + 'H' + f2(x0) + 'Z');
  const len = 2 * ((x1 - x0) + (y1 - y0));
  outlinePath.setAttribute('stroke-dasharray', f2(len) + ' ' + f2(len));
  outlinePath.setAttribute('stroke-dashoffset', String(f2(len)));
  outlinePath.style.opacity = '1';
  svg.classList.add('is-intro');
  const order = (INTRO_ORDER[P.planKey] || []).filter((k) => dom.rooms[k]);
  const n = order.length;
  const stag = n > 1 ? Math.min(0.09, 0.72 / (n - 1)) : 0.09;
  P.intro = {
    t0: performance.now(), len, order, stag,
    state: order.map(() => 0),
    end: INTRO_CONT + (n - 1) * stag + 0.24 + 0.26,
  };
  startTicker();
}
function tickIntro(now) {
  const I = P.intro;
  const el = (now - I.t0) / 1000;
  const cp = clamp01(el / INTRO_CONT);
  outlinePath.setAttribute('stroke-dashoffset', String(f2(I.len * (1 - cp))));
  for (let i = 0; i < I.order.length; i++) {
    const k = I.order[i];
    const d = dom.rooms[k];
    if (!d) continue;
    const start = INTRO_CONT + i * I.stag;
    if (I.state[i] === 0 && el >= start) {
      I.state[i] = 1;
      d.g.classList.add('is-lit');
    } else if (I.state[i] === 1 && el >= start + 0.24) {
      I.state[i] = 2;
      if (P.tapKey !== k) d.g.classList.remove('is-lit');
    }
  }
  if (el >= I.end) endIntro();
}
function endIntro() {
  if (!P.intro) return;
  const I = P.intro;
  for (const k of I.order) {
    const d = dom.rooms[k];
    if (d && P.tapKey !== k) d.g.classList.remove('is-lit');
  }
  outlinePath.style.opacity = '0';
  svg.classList.remove('is-intro');
  P.intro = null;
}

function applyMM(v, instant) {
  const mm = Math.max(0, Math.min(300, Number.isFinite(v) ? v : 200));
  const changed = mm !== P.mm;
  P.mm = mm;
  priceState.mm = mm;
  updatePrice(true);
  if (!changed && !instant) return;
  const T1 = T_STRUCT + mm / 1000, ins1 = mm / 1000;
  if (instant || P.reduced) {
    P.T = T1; P.ins = ins1; P.mmTween = null;
    if (!P.morph) render(P.cur);
    return;
  }
  P.mmTween = { t0: performance.now(), dur: 300, T0: P.T, T1, ins0: P.ins, ins1 };
  startTicker();
}

// Один тик на все переходы: морф плана, толщина стены, цена, вспышка, свет в окнах.
function tickPlan(now) {
  let active = false, needRender = false, ended = false;
  if (P.morph) {
    active = true; needRender = true;
    const t = Math.min(1, (now - P.morph.t0) / P.morph.dur);
    if (t >= 1) {
      const l1 = P.morph.lay1;
      P.S = l1.S; P.ox = l1.ox; P.baseY = l1.baseY; P.H = l1.H;
      P.morph = null;
      P.cur = staticState(P.planKey);
      ended = true;
    } else {
      const e = easeInOut(t);
      const l0 = P.morph.lay0, l1 = P.morph.lay1;
      if (l0 !== l1) {
        P.S = lerp(l0.S, l1.S, e); P.ox = lerp(l0.ox, l1.ox, e);
        P.baseY = lerp(l0.baseY, l1.baseY, e); P.H = lerp(l0.H, l1.H, e);
      }
      P.cur = mixState(P.morph.from, NORM[P.planKey], e);
    }
  }
  if (P.mmTween) {
    active = true; needRender = true;
    const t = Math.min(1, (now - P.mmTween.t0) / P.mmTween.dur);
    const e = easeOut(t);
    P.T = lerp(P.mmTween.T0, P.mmTween.T1, e);
    P.ins = lerp(P.mmTween.ins0, P.mmTween.ins1, e);
    if (t >= 1) { P.T = P.mmTween.T1; P.ins = P.mmTween.ins1; P.mmTween = null; }
  }
  if (needRender) render(P.cur);
  if (ended) finishMorph();
  if (P.intro) { active = true; tickIntro(now); }
  if (priceState.tween) { active = true; tickPrice(now); }
  if (light.anim) { active = true; tickLight(now); }
  return active;
}

// ---------- цена, материал и подпись под планом ----------
const priceSumEl = document.getElementById('price-sum');
const priceLineEl = document.getElementById('price-line');
const lightChoiceEl = document.getElementById('light-choice');
const priceState = { plan: 'b', mat: 'wood', mm: 200, shown: 0, target: 0, tween: null };

function plural(n, one, few, many) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}
function calcPrice(planKey, mat, mm) {
  const n = NORM[planKey];
  const area = n.w * n.h; // = сумма площадей комнат: 96 / 140 / 176
  const wallArea = 2 * (n.w + n.h) * WALL_H;
  const raw = area * PLAN_RATE[mat] + wallArea * (mm / 1000) * INSUL_RATE;
  return { area, wallArea, raw, total: Math.round(raw / 10000) * 10000 };
}
function fmtMln(v) {
  return (v / 1e6).toFixed(1).replace('.', ',') + ' млн ₽';
}
function mmWords(mm) {
  return mm > 0 ? 'с утеплителем ' + mm + ' мм' : 'без утеплителя';
}
function priceLineText(planKey, mm) {
  const y = NORM[planKey].term;
  return 'Стены ' + mmWords(mm) + ', срок ' + y + ' ' + plural(y, 'месяц', 'месяца', 'месяцев');
}
function choiceText(planKey, mat, mm) {
  const p = calcPrice(planKey, mat, mm);
  return 'Дом ' + fmtArea(p.area) + ' м², ' + MAT_NAME[mat] + ', ' + (mm > 0 ? mm + ' мм утеплителя' : 'без утеплителя') + ', ' + fmtMln(p.total) + '.';
}
function updatePrice(animate) {
  if (!priceSumEl) return;
  const st = priceState;
  const p = calcPrice(st.plan, st.mat, st.mm);
  st.target = p.total;
  priceSumEl.dataset.total = String(p.total);
  if (priceLineEl) priceLineEl.textContent = priceLineText(st.plan, st.mm);
  if (lightChoiceEl) lightChoiceEl.textContent = choiceText(st.plan, st.mat, st.mm);
  if (!animate || P.reduced || st.shown === p.total) {
    st.tween = null;
    st.shown = p.total;
    priceSumEl.textContent = fmtMln(p.total);
    return;
  }
  st.tween = { t0: performance.now(), from: st.shown, to: p.total, dur: 500 };
  startTicker();
}
function tickPrice(now) {
  const tw = priceState.tween;
  if (!tw || !priceSumEl) return false;
  const t = Math.min(1, (now - tw.t0) / tw.dur);
  if (t >= 1) {
    priceState.shown = tw.to;
    priceState.tween = null;
    priceSumEl.textContent = fmtMln(tw.to);
    return false;
  }
  const v = lerp(tw.from, tw.to, easeOut(t));
  priceState.shown = v;
  priceSumEl.textContent = fmtMln(v);
  return true;
}

// ---------- переключатели (role=radio, стрелки, roving tabindex) ----------
const plansPickEl = document.querySelector('.plans-pick');
const pickLineEl = document.createElement('span');
pickLineEl.className = 'pick-line';
pickLineEl.setAttribute('aria-hidden', 'true');
let plansRadio = null, matRadio = null;

function setupRadioGroup(group, onPick) {
  const btns = Array.from(group.querySelectorAll('[role="radio"]'));
  const current = () => btns.find((b) => b.getAttribute('aria-checked') === 'true') || btns[0];
  const sync = () => btns.forEach((b) => { b.tabIndex = b === current() ? 0 : -1; });
  const pick = (btn, focus) => {
    if (!btn) return;
    for (const b of btns) b.setAttribute('aria-checked', b === btn ? 'true' : 'false');
    sync();
    onPick(btn);
    if (focus) btn.focus();
  };
  btns.forEach((b, i) => {
    b.addEventListener('click', () => pick(b, false));
    b.addEventListener('keydown', (e) => {
      let ni = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ni = (i + 1) % btns.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ni = (i - 1 + btns.length) % btns.length;
      else if (e.key === 'Home') ni = 0;
      else if (e.key === 'End') ni = btns.length - 1;
      else return;
      e.preventDefault();
      pick(btns[ni], true);
    });
  });
  sync();
  return { pick, current, btns };
}

function movePickLine() {
  if (!plansPickEl || !pickLineEl || !plansRadio) return;
  const b = plansRadio.current();
  if (!b) return;
  const gr = plansPickEl.getBoundingClientRect();
  const br = b.getBoundingClientRect();
  pickLineEl.style.width = br.width.toFixed(1) + 'px';
  pickLineEl.style.transform = 'translateX(' + (br.left - gr.left).toFixed(1) + 'px)';
}

function initPickers() {
  if (plansPickEl) {
    plansPickEl.appendChild(pickLineEl);
    plansRadio = setupRadioGroup(plansPickEl, (btn) => {
      const key = btn.dataset.plan;
      if (!NORM[key] || key === P.planKey) { movePickLine(); return; }
      P.planKey = key;
      priceState.plan = key;
      startMorphTo(key);
      updatePrice(true);
      movePickLine();
    });
    movePickLine();
  }
  const matEl = document.querySelector('.price-mat');
  if (matEl) {
    matRadio = setupRadioGroup(matEl, (btn) => {
      const m = btn.dataset.mat;
      if (!PLAN_RATE[m]) return;
      priceState.mat = m;
      updatePrice(true);
    });
  }
}

// ---------- свет в окнах (.light) ----------
const lightEl = document.getElementById('light');
const lightDarkEl = document.querySelector('.light-dark');
const LIT_D = new Image();
LIT_D.decoding = 'async';
LIT_D.src = 'assets/img/lit.webp';
const LIT_M = new Image();
LIT_M.decoding = 'async';
LIT_M.src = 'assets/img/lit-m.webp';

// Окна в пикселях полного кадра 2560x1440 (из js/one.js); телефонный кадр lit-m.webp
// это кроп x 1360..2560, отмасштабированный в 1000x1200 (общий множитель 1000/1200).
const WIN_FULL = [
  [1524, 482, 1686, 708],
  [1616, 828, 1724, 1088],
  [1866, 380, 2042, 716],
  [1800, 794, 2046, 1136],
  [2524, 400, 2560, 590],
  [2536, 800, 2560, 1110],
];
const WIN_ORDER = [0, 1, 3, 2, 4, 5]; // слева направо, по одному
const L_N = WIN_ORDER.length;
const L_STAG = 0.18, L_RISE = 0.09, L_SETTLE = 0.55, L_PEAK = 1.14;
const L_FADE_START = (L_N - 1) * L_STAG + 0.4;
const L_FADE = 0.9;
const L_TOTAL = L_FADE_START + L_FADE;

const light = { on: false, anim: null };
const lightGeom = { cw: 0, ch: 0, dpr: 1, scale: 1, dx: 0, dy: 0, mobile: false, img: null, wins: [], masks: [] };
let lightCanvas = null, lctx = null;

function ensureLightCanvas() {
  if (lightCanvas || !lightEl) return;
  lightCanvas = document.createElement('canvas');
  lightCanvas.className = 'light-canvas';
  lightCanvas.id = 'light-canvas';
  lightCanvas.setAttribute('aria-hidden', 'true');
  const before = lightEl.querySelector('.light-copy');
  if (before) lightEl.insertBefore(lightCanvas, before); else lightEl.appendChild(lightCanvas);
  lctx = lightCanvas.getContext('2d');
}

function buildMasks() {
  const dpr = lightGeom.dpr;
  lightGeom.masks = lightGeom.wins.map((w) => {
    const pad = 10;
    const w0 = Math.floor(w.x0 - pad), h0 = Math.floor(w.y0 - pad);
    const w1 = Math.ceil(w.x1 + pad), h1 = Math.ceil(w.y1 + pad);
    const cw = Math.max(2, w1 - w0), ch = Math.max(2, h1 - h0);
    const c = document.createElement('canvas');
    c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    g.fillStyle = '#fff';
    g.filter = 'blur(5px)';
    g.fillRect(w.x0 - w0, w.y0 - h0, Math.max(0.5, w.x1 - w.x0), Math.max(0.5, w.y1 - w.y0));
    const tc = document.createElement('canvas');
    tc.width = c.width; tc.height = c.height;
    return { canvas: c, tmp: tc, tg: tc.getContext('2d'), x: w0, y: h0, w: cw, h: ch };
  });
}

function layoutLight() {
  if (!lightDarkEl || !lightEl) return;
  const box = lightDarkEl.getBoundingClientRect();
  const cw = Math.round(box.width), ch = Math.round(box.height);
  if (cw < 10 || ch < 10) { lightGeom.cw = 0; return; }
  ensureLightCanvas();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  lightCanvas.width = Math.round(cw * dpr);
  lightCanvas.height = Math.round(ch * dpr);
  const mobile = MQ_M.matches;
  const I = mobile ? { w: 1000, h: 1200, px: 0.5, py: 0.5 } : { w: 2560, h: 1440, px: 1, py: 0.6 };
  const scale = Math.max(cw / I.w, ch / I.h);
  const dw = I.w * scale, dh = I.h * scale;
  const dx = (cw - dw) * I.px, dy = (ch - dh) * I.py;
  const k = mobile ? 1000 / 1200 : 1;
  const wins = WIN_FULL.map(([x0, y0, x1, y1]) => {
    const rx0 = mobile ? (x0 - 1360) * k : x0;
    const rx1 = mobile ? (x1 - 1360) * k : x1;
    const ry0 = mobile ? y0 * k : y0;
    const ry1 = mobile ? y1 * k : y1;
    return { x0: dx + rx0 * scale, y0: dy + ry0 * scale, x1: dx + rx1 * scale, y1: dy + ry1 * scale };
  });
  Object.assign(lightGeom, { cw, ch, dpr, scale, dx, dy, mobile, wins, img: mobile ? LIT_M : LIT_D });
  buildMasks();
  if (light.on && !light.anim) drawLightFinal();
  else if (!light.on) clearLight();
}

function winLevel(pos, t) {
  const u = t - pos * L_STAG;
  if (u <= 0) return 0;
  if (u < L_RISE) { const x = u / L_RISE; return L_PEAK * (1 - (1 - x) * (1 - x)); }
  const x = Math.min(1, (u - L_RISE) / L_SETTLE);
  const e = x * x * (3 - 2 * x);
  return L_PEAK - (L_PEAK - 1) * e;
}
function fullLit(t) {
  const u = (t - L_FADE_START) / L_FADE;
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return u * u * (3 - 2 * u);
}
function clearLight() {
  if (!lctx || !lightCanvas) return;
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalAlpha = 1;
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
}
function drawLitFull(g) {
  const G = lightGeom, img = G.img;
  if (!img || !img.complete || !img.naturalWidth) return false;
  g.drawImage(img, G.dx, G.dy, img.naturalWidth * G.scale, img.naturalHeight * G.scale);
  return true;
}
function drawLightFinal() {
  if (!lctx || !lightCanvas || !lightGeom.cw) return;
  clearLight();
  lctx.setTransform(lightGeom.dpr, 0, 0, lightGeom.dpr, 0, 0);
  drawLitFull(lctx);
}
function drawLight(t) {
  if (!lctx || !lightCanvas || !lightGeom.cw) return;
  const G = lightGeom, g = lctx, dpr = G.dpr, img = G.img;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
  if (!img || !img.complete || !img.naturalWidth) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const dw = img.naturalWidth * G.scale, dh = img.naturalHeight * G.scale;
  for (let pos = 0; pos < L_N; pos++) {
    const L = winLevel(pos, t);
    if (L <= 0.002) continue;
    const M = G.masks[WIN_ORDER[pos]];
    if (!M) continue;
    const tg = M.tg;
    tg.setTransform(1, 0, 0, 1, 0, 0);
    tg.globalCompositeOperation = 'source-over';
    tg.globalAlpha = 1;
    tg.clearRect(0, 0, M.tmp.width, M.tmp.height);
    tg.setTransform(dpr, 0, 0, dpr, 0, 0);
    tg.drawImage(img, G.dx - M.x, G.dy - M.y, dw, dh);
    tg.setTransform(1, 0, 0, 1, 0, 0);
    tg.globalCompositeOperation = 'destination-in';
    tg.drawImage(M.canvas, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = Math.min(1, L);
    g.drawImage(M.tmp, M.x, M.y, M.w, M.h);
    if (L > 1) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = Math.min(0.4, (L - 1) * 2.0);
      g.drawImage(M.tmp, M.x, M.y, M.w, M.h);
    }
  }
  const fp = fullLit(t);
  if (fp > 0) {
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = fp;
    drawLitFull(g);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
function tickLight(now) {
  if (!light.anim) return false;
  const t = (now - light.anim.t0) / 1000;
  if (t >= L_TOTAL) {
    light.anim = null;
    drawLightFinal();
    return false;
  }
  drawLight(t);
  return true;
}
function onLitLoad() {
  if (!light.on || light.anim || !lightGeom.cw) return;
  drawLightFinal();
}
function turnOnLight() {
  ensureLightCanvas();
  if (!lightGeom.cw) layoutLight();
  light.on = true;
  if (lightCanvas) lightCanvas.classList.add('is-on');
  if (P.reduced) { light.anim = null; drawLightFinal(); return; }
  clearLight();
  if (!lightGeom.cw) return;
  drawLight(0);
  light.anim = { t0: performance.now() };
  startTicker();
}
function turnOffLight() {
  light.on = false;
  light.anim = null;
  if (lightCanvas) lightCanvas.classList.remove('is-on');
  if (P.reduced) { clearLight(); return; }
  window.setTimeout(() => { if (!light.on) clearLight(); }, 420);
}

function initLight() {
  if (!lightEl) return;
  ensureLightCanvas();
  layoutLight();
  if (window.ResizeObserver && lightDarkEl) new ResizeObserver(() => layoutLight()).observe(lightDarkEl);
  window.addEventListener('resize', () => layoutLight());
  if (MQ_M.addEventListener) MQ_M.addEventListener('change', () => layoutLight());
  LIT_D.addEventListener('load', onLitLoad);
  LIT_M.addEventListener('load', onLitLoad);
  const form = document.getElementById('light-form');
  const input = document.getElementById('light-name');
  const doneEl = document.getElementById('light-done');
  const btn = form ? form.querySelector('button[type="submit"]') : null;
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (light.on) {
      turnOffLight();
      if (btn) btn.textContent = 'Отправить расчёт';
      if (doneEl) doneEl.textContent = '';
      return;
    }
    turnOnLight();
    if (btn) btn.textContent = 'Выключить свет';
    if (doneEl) {
      const nm = input ? input.value.trim() : '';
      doneEl.textContent = nm
        ? nm + ', свет включён. Это демо, расчёт никуда не ушёл.'
        : 'Свет включён. Это демо, расчёт никуда не ушёл.';
    }
  });
}

// ---------- запуск ----------
function readMM() {
  const v = parseFloat(document.documentElement.dataset.mm);
  return Number.isFinite(v) ? Math.max(0, Math.min(300, v)) : 200;
}

function initPlan() {
  if (!drawEl) return;
  drawEl.appendChild(svg);
  P.capEl = document.createElement('p');
  P.capEl.className = 'plans-caption';
  P.capEl.id = 'plans-caption';
  P.capEl.setAttribute('aria-live', 'polite');
  drawEl.appendChild(P.capEl);
  P.mm = 200; P.T = T_STRUCT + 0.2; P.ins = 0.2; P.manual = false;
  P.reduced = REDUCED.matches;
  if (REDUCED.addEventListener) REDUCED.addEventListener('change', () => { P.reduced = REDUCED.matches; });
  const checked = document.querySelector('.plans-pick [role="radio"][aria-checked="true"]');
  const key0 = checked && NORM[checked.dataset.plan] ? checked.dataset.plan : 'b';
  P.planKey = key0;
  P.info = NORM[key0].rooms;
  P.prevInfo = P.info;
  P.cur = staticState(key0);
  layout();
  if (window.ResizeObserver) {
    new ResizeObserver(() => {
      if (P.morph) {
        const w = drawEl ? drawEl.clientWidth : 0;
        if (Math.abs(w - P.W) < 0.5) return; // своя смена высоты под новый дом не рвёт переход
      }
      layout();
    }).observe(drawEl);
  }
  window.addEventListener('resize', () => { movePickLine(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layout(); });
  if (P.reduced) P.introDone = true;
  else if (window.IntersectionObserver) {
    const io = new IntersectionObserver((ents) => {
      for (const e of ents) {
        if (e.isIntersecting) { io.disconnect(); armIntro(); break; }
      }
    }, { threshold: 0.25 });
    io.observe(drawEl);
  } else armIntro();
}

function init() {
  initPlan();
  priceState.plan = P.planKey;
  priceState.mm = P.mm;
  const matChecked = document.querySelector('.price-mat [role="radio"][aria-checked="true"]');
  if (matChecked && PLAN_RATE[matChecked.dataset.mat]) priceState.mat = matChecked.dataset.mat;
  initPickers();
  updatePrice(false);
  initLight();
  // До первого касания стены человеком цена и толщина считаются от 200 мм (итог автопоказа).
  const onManual = (e) => {
    if (!e.isTrusted) return;
    const t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest('#wall-canvas, #wall-range')) return;
    if (!P.manual) {
      P.manual = true;
      const v = parseFloat(document.documentElement.dataset.mm);
      if (Number.isFinite(v)) applyMM(v, true);
    }
  };
  window.addEventListener('pointerdown', onManual, true);
  window.addEventListener('keydown', onManual, true);
  window.addEventListener('input', onManual, true);
  window.addEventListener('wall:change', (e) => {
    if (!P.manual) return;
    const v = e && e.detail ? e.detail.mm : undefined;
    if (v === undefined || v === null || v === '') return;
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    applyMM(n, false);
  });
}

window.__plans = {
  state() {
    const rooms = {};
    if (P.cur) {
      for (const k in P.cur.rooms) {
        const r = P.cur.rooms[k];
        rooms[k] = {
          x: P.ox + r.x * P.S,
          y: P.baseY - (r.yb + r.h) * P.S,
          w: r.w * P.S,
          h: r.h * P.S,
        };
      }
    }
    const wr = {}, ww = {}, wd = {};
    if (P.cur) {
      for (const k in P.cur.rooms) {
        const r = P.cur.rooms[k];
        wr[k] = { x: r.x, yb: r.yb, w: r.w, h: r.h, area: r.w * r.h, name: (P.info[k] || INFO[k]).name };
      }
      for (const k in P.cur.walls) { const w = P.cur.walls[k]; ww[k] = { o: w.o, at: w.at, a: w.a, b: w.b }; }
      for (const k in P.cur.doors) {
        const d = P.cur.doors[k];
        wd[k] = { wall: d.wall, a: d.a, b: d.b, alpha: d.alpha === undefined ? 1 : d.alpha, swing: d.swing, hinge: d.hinge, leaf: d.leaf };
      }
    }
    return {
      plan: P.planKey, mm: P.mm, T: P.T, ins: P.ins, S: P.S, ox: P.ox, baseY: P.baseY,
      W: P.W, H: P.H, morph: !!P.morph, intro: !!P.intro, introDone: P.introDone,
      reduced: P.reduced, mobile: MQ_M.matches, manual: !!P.manual,
      caption: P.capEl ? P.capEl.textContent : '', fit: P.fit, rooms,
      world: { w: P.cur ? P.cur.planW : 0, h: P.cur ? P.cur.planH : 0, rooms: wr, walls: ww, doors: wd },
    };
  },
  price() {
    return {
      plan: priceState.plan, mat: priceState.mat, mm: priceState.mm,
      total: priceState.target, shown: priceState.shown, tween: !!priceState.tween,
      sumText: priceSumEl ? priceSumEl.textContent : '',
      lineText: priceLineEl ? priceLineEl.textContent : '',
      choiceText: lightChoiceEl ? lightChoiceEl.textContent : '',
    };
  },
  light() {
    const box = lightDarkEl ? lightDarkEl.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    return {
      on: light.on, anim: !!light.anim,
      loaded: !!(lightGeom.img && lightGeom.img.complete && lightGeom.img.naturalWidth > 0),
      cw: lightGeom.cw, ch: lightGeom.ch,
      box: { left: box.left, top: box.top, width: box.width, height: box.height },
      wins: lightGeom.wins.map((w) => ({ x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1 })),
      canvasOpacity: lightCanvas ? parseFloat(getComputedStyle(lightCanvas).opacity) : 0,
    };
  },
  calc: calcPrice,
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
