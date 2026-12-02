// Панель 3D-конструктора: Модель / Рисунок + «Своя надпись» / Металл,
// виды камеры, «Вращение», размер в мм, скачивание PNG.
import { BLANKS_3D } from './blanks3d.js';
import { DESIGNS, designUrl, getDesign } from '../catalog.js';
import { buildToken } from './geometry.js';
import { buildCutSvg, buildCutDxf, cutFileBase } from './cut-export.js';
import { setToken, setView, setSpin, getSpin } from './stage3d.js';

const el = (id) => document.getElementById(id);
const all = (sel) => document.querySelectorAll(sel);
export const state3d = {
  blankId: 'dogtag', designId: 'starArmy', text: 'АРМИЯ/РОССИИ',
  metal: 'steel', size: 65, chain: false,
};
let building = 0;
let lastRes = null; // последняя собранная модель — источник экспорта резки

function drawMini(canvas, blank) {
  const dpr = 2, w = 120, h = 96;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  const shape = blank.buildShape();
  const pts = shape.getPoints(24);
  const sc = Math.min(w / (blank.w + 4), h / (blank.h + 4)) * dpr * 0.9;
  ctx.save();
  ctx.translate(w * dpr / 2, h * dpr / 2);
  ctx.scale(sc, -sc); // Y вверх
  ctx.fillStyle = '#c9ced6';
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.fill();
  for (const hole of shape.holes) {
    const hp = hole.getPoints(24);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    hp.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

function buildBlankList() {
  const list = el('blank3dList');
  for (const b of BLANKS_3D) {
    const card = document.createElement('button');
    card.className = 'card' + (b.id === state3d.blankId ? ' selected' : '');
    card.dataset.blank3d = b.id;
    card.innerHTML = `<canvas class="mini-preview"></canvas><h3>${b.name}</h3><div class="meta">${b.size}</div>`;
    drawMini(card.querySelector('canvas'), b);
    card.onclick = () => { state3d.blankId = b.id; sync(); rebuild(); };
    list.appendChild(card);
  }
}

function buildDesignGrid() {
  const grid = el('design3dGrid');
  for (const d of DESIGNS) {
    const card = document.createElement('button');
    card.className = 'card' + (d.id === state3d.designId ? ' selected' : '');
    card.dataset.design3d = d.id;
    card.innerHTML = `<div class="design-thumb"><img src="${designUrl(d)}" alt="${d.name}"></div><h3>${d.name}</h3>`;
    card.onclick = () => { state3d.designId = d.id; sync(); rebuild(); };
    grid.appendChild(card);
  }
}

function sync() {
  all('#blank3dList .card').forEach((c) => c.classList.toggle('selected', c.dataset.blank3d === state3d.blankId));
  all('#design3dGrid .card').forEach((c) => c.classList.toggle('selected', c.dataset.design3d === state3d.designId));
  all('#metal3d .swatch').forEach((c) => c.classList.toggle('selected', c.dataset.metal3d === state3d.metal));
}

async function rebuild() {
  const id = ++building;
  const res = await buildToken(state3d);
  if (id !== building) return;
  lastRes = res;
  setToken(res, state3d.metal, state3d.chain);
  const d = getDesign(state3d.designId);
  el('info3d').innerHTML = `<strong>${res.blank.name}</strong> · ${d ? d.name : '—'}${state3d.text ? ` · «${state3d.text.toUpperCase()}»` : ''}<br>${res.blank.size}`;
  el('size3dLabel').textContent = res.designW ? `Рисунок ~${res.designW} мм по ширине` : 'Без рисунка';
}

export function initToken3DUI() {
  el('text3d').value = state3d.text;
  el('chain3d').checked = state3d.chain;
  el('chain3d').onchange = (e) => { state3d.chain = e.target.checked; rebuild(); };
  buildBlankList();
  buildDesignGrid();
  sync();
  all('#metal3d .swatch').forEach((b) => {
    b.onclick = () => { state3d.metal = b.dataset.metal3d; sync(); rebuild(); };
  });
  all('#view3dBtns [data-view]').forEach((b) => {
    b.onclick = () => { setSpin(false); setView(b.dataset.view); };
  });
  el('spin3d').onclick = () => setSpin(!getSpin());
  let timer = null;
  el('text3d').oninput = (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => { state3d.text = e.target.value; rebuild(); }, 350);
  };
  // Enter в однострочном поле вставляет «/» — явный перенос строки.
  el('text3d').onkeydown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const inp = e.target;
    const s = inp.selectionStart ?? inp.value.length;
    const t = inp.selectionEnd ?? s;
    inp.value = inp.value.slice(0, s) + '/' + inp.value.slice(t);
    inp.selectionStart = inp.selectionEnd = s + 1;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  };
  el('size3dRange').oninput = (e) => { state3d.size = +e.target.value; rebuild(); };
  el('download3dBtn').onclick = () => {
    api().canvas.toBlob((b) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'token-3d.png';
      a.click();
    });
  };
  el('cutSvgBtn').onclick = () => downloadCut('svg');
  el('cutDxfBtn').onclick = () => downloadCut('dxf');
  // Для тестов: текущая геометрия резки (SVG/DXF) без скачивания файла.
  api().cutExport = () => ({
    name: `${cutFileBase(lastRes, state3d.designId)}.svg`,
    svg: buildCutSvg(lastRes),
    dxf: buildCutDxf(lastRes),
    w: lastRes.blank.w, h: lastRes.blank.h,
  });
  rebuild();
}

function downloadCut(ext) {
  const base = cutFileBase(lastRes, state3d.designId);
  const isSvg = ext === 'svg';
  const blob = new Blob([isSvg ? buildCutSvg(lastRes) : buildCutDxf(lastRes)],
    { type: isSvg ? 'image/svg+xml' : 'application/dxf' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${base}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function api() { return window.__token3d; }
