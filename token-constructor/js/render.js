import { getBlank } from './blanks.js';
import { getDesign, designUrl } from './catalog.js';
export const METALS = {
  steel: { stops: ['#e9edf1', '#9aa3ad', '#d7dde3'], edge: '#7d858f' },
  brass: { stops: ['#f3d98b', '#b8892f', '#e8c66a'], edge: '#8f6a20' },
  black: { stops: ['#3a3d42', '#15171a', '#2c2f34'], edge: '#0c0d10' },
};
const imgCache = new Map();
const grad = (ctx, stops, x0, y0, x1, y1) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop([0, 0.55, 1][i], c));
  return g;
};
export async function loadDesignImage(design) {
  if (imgCache.has(design.id)) return imgCache.get(design.id);
  const res = await fetch(designUrl(design));
  const text = (await res.text()).replaceAll('currentColor', '#111114');
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
  await img.decode();
  imgCache.set(design.id, img);
  return img;
}
export function drawBackground(ctx, w, h) {
  ctx.fillStyle = grad(ctx, ['#3a342c', '#2b2620', '#221e19'], 0, 0, w, h);
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * 0.05;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,244,214,${a})` : `rgba(0,0,0,${a * 1.4})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}
// Маска прорезки в мм-координатах: дырка + рисунок (shiftPx — сдвиг фаски).
function cutMask(ctx, blank, designImg, sizePct, shiftPx, s) {
  ctx.beginPath();
  ctx.arc(blank.hole.x + shiftPx / s, blank.hole.y + shiftPx / s, blank.hole.r, 0, Math.PI * 2);
  ctx.fill();
  if (designImg) {
    const side = Math.min(blank.inner.w, blank.inner.h) * (sizePct / 100);
    ctx.drawImage(designImg,
      blank.inner.x + (blank.inner.w - side) / 2 + shiftPx / s,
      blank.inner.y + (blank.inner.h - side) / 2 + shiftPx / s, side, side);
  }
}
export async function renderToken(state) {
  const blank = getBlank(state.blankId);
  const design = getDesign(state.designId);
  const token = document.getElementById('tokenCanvas');
  const bg = document.getElementById('bgCanvas');
  const S = Math.round((token.parentElement.clientWidth || 520) * Math.min(devicePixelRatio || 1, 2));
  if (token.width !== S) { token.width = token.height = bg.width = bg.height = S; }
  const designImg = await loadDesignImage(design);
  const ctx = token.getContext('2d');
  const m = METALS[state.metal];
  // Жетон занимает не больше 70% ширины канваса и центрируется; канвас живёт в
  // .swing (inset 8% внутри сцены), поэтому при повороте ±22° углы не обрезаются.
  const s = (0.70 * S) / Math.max(blank.w, blank.h);
  const ox = (S - blank.w * s) / 2;
  const oy = (S - blank.h * s) / 2;
  const mm = (fn) => { ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s); fn(); ctx.restore(); };
  ctx.clearRect(0, 0, S, S);
  mm(() => {
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    ctx.fillStyle = grad(ctx, m.stops, 0, 0, blank.w * 0.7, blank.h);
    ctx.fill(blank.buildPath());
    ctx.globalCompositeOperation = 'source-atop';
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1 / s;
    for (let i = 0; i < 60; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (i / 59) * blank.h);
      ctx.lineTo(blank.w, (i / 59) * blank.h);
      ctx.stroke();
    }
  });
  mm(() => {
    ctx.globalCompositeOperation = 'destination-out';
    cutMask(ctx, blank, designImg, state.size, 0, s);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = m.edge;
    ctx.lineWidth = 2 / s;
    ctx.stroke(blank.buildPath());
  });
  drawBevel(ctx, token, blank, designImg, state.size, s, ox, oy);
  drawRing(ctx, blank, s, ox, oy);
  drawBgOnce(bg, S);
  return { blank, design };
}
function drawBevel(ctx, token, blank, designImg, sizePct, s, ox, oy) {
  const b = new OffscreenCanvas(token.width, token.height);
  const bc = b.getContext('2d');
  bc.drawImage(token, 0, 0);
  bc.globalCompositeOperation = 'destination-out';
  bc.save();
  bc.scale(s, s);
  bc.translate(ox / s, oy / s);
  cutMask(bc, blank, designImg, sizePct, 1, s);
  bc.restore();
  bc.globalCompositeOperation = 'source-atop';
  bc.fillStyle = 'rgba(0,0,0,0.35)';
  bc.fillRect(0, 0, b.width, b.height);
  ctx.drawImage(b, 0, 0);
}
function drawRing(ctx, blank, s, ox, oy) {
  const cx = blank.hole.x * s + ox, cy = blank.hole.y * s + oy;
  const r = (blank.hole.r + 1.8) * s;
  ctx.save();
  ctx.lineWidth = blank.hole.r * 0.7 * s;
  ctx.strokeStyle = grad(ctx, ['#f2f4f6', '#8d959e', '#e4e8ec'], cx - r, cy - r, cx + r, cy + r);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
function drawBgOnce(bg, S) {
  if (bg.dataset.drawn === String(S)) return;
  drawBackground(bg.getContext('2d'), S, S);
  bg.dataset.drawn = String(S);
}