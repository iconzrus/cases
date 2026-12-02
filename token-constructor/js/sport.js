// Карточка игрока: чистый рендер (без DOM). UI — в sport-ui.js.
import { W, H, SLOT, STAT_ROWS, RATING } from './templates.js';

const PI2 = Math.PI * 2;

// Щитообразная форма карточки со срезанными углами.
function cardPath(ctx) {
  const c = 44;
  ctx.beginPath();
  ctx.moveTo(c, 0); ctx.lineTo(W - c, 0); ctx.lineTo(W, c);
  ctx.lineTo(W, H - c); ctx.lineTo(W - c, H); ctx.lineTo(c, H);
  ctx.lineTo(0, H - c); ctx.lineTo(0, c);
  ctx.closePath();
}

function drawCardBase(ctx, t, opts = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  t.bg.forEach((c, i) => g.addColorStop(i / (t.bg.length - 1), c));
  cardPath(ctx); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = t.accent; cardPath(ctx); ctx.stroke();
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillStyle = t.text; ctx.font = '700 120px system-ui'; ctx.fillText(RATING, 64, 172);
  ctx.fillStyle = t.accent; ctx.font = '700 44px system-ui';
  ctx.fillText(opts.position || 'НАП', 70, 228);
  // имя: прописные, до 14 знаков, 64px, сжимается под ширину карточки
  const name = String(opts.name || '').toUpperCase().slice(0, 14);
  let size = 64;
  ctx.font = `700 ${size}px system-ui`;
  while (size > 34 && ctx.measureText(name).width > W - 100) {
    size -= 2; ctx.font = `700 ${size}px system-ui`;
  }
  // имя и статы — тёмным цветом шаблона (на «Золоте» акцент золотистый и
  // сливается с фоном, поэтому fillStyle сбрасывается явно)
  ctx.textAlign = 'center'; ctx.fillStyle = t.text; ctx.fillText(name, W / 2, 668);
  ctx.strokeStyle = t.divider; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(110, 700); ctx.lineTo(W - 110, 700); ctx.stroke();
  STAT_ROWS.forEach((row, r) => row.forEach(([label, val], c) => {
    const x = c === 0 ? 300 : 505, y = 758 + r * 52;
    ctx.fillStyle = t.text;
    ctx.textAlign = 'right'; ctx.font = '600 30px system-ui'; ctx.globalAlpha = 0.72;
    ctx.fillText(label, x - 12, y); ctx.globalAlpha = 1;
    ctx.textAlign = 'left'; ctx.font = '700 36px system-ui'; ctx.fillText(String(val), x, y);
  }));
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
}

// Окно лица: подложка + нейтральный силуэт-заглушка.
function drawSlot(ctx, t) {
  ctx.save();
  ctx.beginPath(); ctx.arc(SLOT.cx, SLOT.cy, SLOT.rx, 0, PI2); ctx.clip();
  ctx.fillStyle = t.slotBg;
  ctx.fillRect(SLOT.cx - SLOT.rx, SLOT.cy - SLOT.ry, SLOT.rx * 2, SLOT.ry * 2);
  ctx.fillStyle = t.silhouette;
  ctx.beginPath(); ctx.arc(SLOT.cx, SLOT.cy - 52, 62, 0, PI2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(SLOT.cx, SLOT.cy + 150, 128, 96, 0, Math.PI, PI2); ctx.fill();
  ctx.restore();
}

// Внутренняя тень 6px по краю окна + тонкий акцентный обод.
function drawSlotRing(ctx, t) {
  const r = SLOT.rx;
  const g = ctx.createRadialGradient(SLOT.cx, SLOT.cy, r - 6, SLOT.cx, SLOT.cy, r);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, t.ring);
  ctx.beginPath(); ctx.arc(SLOT.cx, SLOT.cy, r, 0, PI2);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = t.accent;
  ctx.beginPath(); ctx.arc(SLOT.cx, SLOT.cy, r + 1.5, 0, PI2); ctx.stroke();
}

export function drawCard(ctx, t, opts = {}) {
  drawCardBase(ctx, t, opts);
  drawSlot(ctx, t);
  drawSlotRing(ctx, t);
}

export function drawMini(canvas, t) {
  const dpr = 2, w = 170, h = 239, s = Math.min(w / W, h / H) * dpr;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.translate((w * dpr - W * s) / 2, (h * dpr - H * s) / 2);
  ctx.scale(s, s);
  drawCard(ctx, t);
  ctx.restore();
}
