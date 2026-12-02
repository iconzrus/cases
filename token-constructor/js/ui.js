import { BLANKS } from './blanks.js';
import { DESIGNS, CATEGORIES, designUrl } from './catalog.js';
import { loadDesignImage } from './render.js';
export const state = { blankId: 'army', designId: 'heart', size: 70, metal: 'steel', animation: true };
let rerender = null;
const el = (id) => document.getElementById(id);
const all = (sel) => document.querySelectorAll(sel);
function drawMini(canvas, blank) {
  const dpr = 2, w = 120, h = 96;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  const s = Math.min(w / blank.w, h / blank.h) * dpr * 0.85;
  ctx.save();
  ctx.translate(w * dpr / 2 - blank.w * s / 2, h * dpr / 2 - blank.h * s / 2);
  ctx.scale(s, s);
  ctx.fillStyle = '#c9ced6'; ctx.fill(blank.buildPath());
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(blank.hole.x, blank.hole.y, blank.hole.r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
export function buildBlankList() {
  const list = el('blankList');
  list.innerHTML = '';
  for (const b of BLANKS) {
    const card = document.createElement('button');
    card.className = 'card' + (b.id === state.blankId ? ' selected' : '');
    card.dataset.blank = b.id;
    card.innerHTML = `<canvas class="mini-preview"></canvas><h3>${b.name}</h3><div class="meta">${b.size}</div>`;
    drawMini(card.querySelector('canvas'), b);
    card.onclick = () => {
      state.blankId = b.id; state.metal = b.metal; el('metalSelect').value = b.metal;
      syncSelection(); rerender();
    };
    list.appendChild(card);
  }
}
export async function buildDesignGrid() {
  const grid = el('designGrid');
  grid.innerHTML = '';
  for (const d of DESIGNS) {
    const card = document.createElement('button');
    card.className = 'card' + (d.id === state.designId ? ' selected' : '');
    card.dataset.design = d.id;
    card.dataset.cat = d.cat;
    card.innerHTML = `<div class="design-thumb"><img src="${designUrl(d)}" alt="${d.name}"></div><h3>${d.name}</h3>`;
    card.onclick = () => { state.designId = d.id; syncSelection(); rerender(); };
    grid.appendChild(card);
  }
  for (const d of DESIGNS) await loadDesignImage(d);
}
export function buildChips() {
  const wrap = el('designChips');
  wrap.innerHTML = '';
  for (const c of CATEGORIES) {
    const chip = document.createElement('button');
    chip.className = 'chip' + (c === 'Все' ? ' selected' : '');
    chip.textContent = c;
    chip.onclick = () => {
      wrap.querySelectorAll('.chip').forEach((x) => x.classList.remove('selected'));
      chip.classList.add('selected');
      all('#designGrid .card').forEach((card) => {
        card.style.display = c === 'Все' || card.dataset.cat === c ? '' : 'none'; });
    };
    wrap.appendChild(chip);
  }
}
function syncSelection() {
  all('#blankList .card').forEach((c) => c.classList.toggle('selected', c.dataset.blank === state.blankId));
  all('#designGrid .card').forEach((c) => c.classList.toggle('selected', c.dataset.design === state.designId));
}
export function showToast(msg) {
  const t = el('toast'); t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => t.classList.add('hidden'), 2600);}
function initTabs() {
  all('#tabs .tab').forEach((tab) => {
    tab.onclick = () => {
      all('#tabs .tab').forEach((x) => x.classList.remove('active'));
      tab.classList.add('active');
      el('tab-tokens').classList.toggle('hidden', tab.dataset.tab !== 'tokens'); el('tab-sport').classList.toggle('hidden', tab.dataset.tab !== 'sport');
      if (tab.dataset.tab === 'tokens') rerender();
    };
  });
}
// Блик: диагональная белая полоса, период 3 c, только когда включена анимация.
function startGlint() {
  const c = el('glintCanvas'), ctx = c.getContext('2d'), t0 = performance.now();
  const frame = (t) => {
    requestAnimationFrame(frame);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (c.width !== c.parentElement.clientWidth * dpr) c.width = c.height = c.parentElement.clientWidth * dpr;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!state.animation || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const x = (((t - t0) % 3000) / 3000 * 2.6 - 1.3) * c.width;
    const g = ctx.createLinearGradient(x - c.width * 0.22, 0, x + c.width * 0.22, c.height);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
  };
  requestAnimationFrame(frame);
  el('animToggle').onchange = (e) => {
    state.animation = e.target.checked; el('previewWrap').classList.toggle('anim', state.animation);
  };
}
export function initTokenUI(rerenderFn) {
  rerender = rerenderFn;
  initTabs();
  buildBlankList();
  buildChips();
  buildDesignGrid();
  startGlint();
  el('sizeRange').oninput = (e) => { state.size = +e.target.value; rerender(); };
  el('metalSelect').onchange = (e) => { state.metal = e.target.value; rerender(); };
  el('orderBtn').onclick = () => showToast('Заявка отправлена (демо)');
  window.addEventListener('resize', () => rerender());
}
