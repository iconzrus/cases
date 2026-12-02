// Карточка игрока: состояние и UI вкладки «Спорт».
import { showToast } from './ui.js';
import { TEMPLATES, W, H, SLOT, getTemplate } from './templates.js';
import { drawFace, ensureDetector } from './face.js';
import { drawCard, drawMini } from './sport.js';

let current = TEMPLATES[0];
let photo = null;
const PI2 = Math.PI * 2;
const $ = (id) => document.getElementById(id);

const uiState = () => ({ name: $('cardName').value, position: $('positionSelect').value });

async function compose() {
  const ctx = $('sportCanvas').getContext('2d');
  ctx.clearRect(0, 0, W, H);
  drawCard(ctx, current, uiState());
  if (photo) {
    let box = null;
    try {
      const dets = (await ensureDetector()).detect(photo).detections || [];
      box = dets.length ? dets.reduce((a, b) => (a.boundingBox.width * a.boundingBox.height
        > b.boundingBox.width * b.boundingBox.height ? a : b)).boundingBox : null;
    } catch (e) {
      console.warn('detector', e);
      showToast('Детектор лиц недоступен, фото вставлено целиком');
    }
    if (box) {
      drawFace(ctx, photo, box, SLOT, current.skin);
    } else {
      showToast('Лицо не найдено, попробуйте фото анфас');
      ctx.save();
      ctx.beginPath(); ctx.arc(SLOT.cx, SLOT.cy, SLOT.rx, 0, PI2); ctx.clip();
      ctx.drawImage(photo, SLOT.cx - SLOT.rx, SLOT.cy - SLOT.ry, SLOT.rx * 2, SLOT.ry * 2);
      ctx.restore();
    }
  }
}

function selectTemplate(t) {
  current = t;
  $('styleSelect').value = t.id;
  document.querySelectorAll('#templateList .card').forEach((c) =>
    c.classList.toggle('selected', c.dataset.tpl === t.id));
  compose();
}

export function initSportTab() {
  const list = $('templateList');
  for (const t of TEMPLATES) {
    const card = document.createElement('button');
    card.className = 'card' + (t === current ? ' selected' : '');
    card.dataset.tpl = t.id;
    card.innerHTML = `<canvas class="mini-preview"></canvas><h3>${t.name}</h3>`;
    card.onclick = () => selectTemplate(t);
    drawMini(card.querySelector('canvas'), t);
    list.appendChild(card);
  }
  const input = $('photoInput');
  $('uploadBtn').onclick = () => input.click();
  $('styleSelect').onchange = (e) => selectTemplate(getTemplate(e.target.value));
  $('cardName').oninput = () => compose();
  $('positionSelect').onchange = () => compose();
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    const img = new Image();
    img.src = URL.createObjectURL(file);
    try { await img.decode(); } catch { showToast('Не удалось открыть файл'); return; }
    photo = img;
    await compose();
  };
  $('downloadBtn').onclick = () => $('sportCanvas').toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sport-card-${current.id}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  compose();
}
