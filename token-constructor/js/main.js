import { state, initTokenUI } from './ui.js';
import { renderToken } from './render.js';
import { initSportTab } from './sport-ui.js';
import { initToken3D } from './token3d/main3d.js';

let pending = 0;

async function rerender() {
  const id = ++pending;
  const info = await renderToken(state);
  if (id !== pending) return;
  document.getElementById('resultInfo').innerHTML =
    `<strong>${info.blank.name}</strong> · ${info.design.name}<br>${info.blank.size}, ${metalLabel(state.metal)}`;
}

function metalLabel(m) {
  return m === 'steel' ? 'сталь' : m === 'brass' ? 'латунь' : 'чёрный анод';
}

// ?freeze=22: пауза кадра на 22°, блик выключен (проверка обрезки краёв).
const freeze = new URLSearchParams(location.search).get('freeze');
if (freeze !== null) {
  const wrap = document.getElementById('previewWrap');
  wrap.dataset.freeze = freeze;
  wrap.style.setProperty('--freeze-rot', `${freeze}deg`);
  state.animation = false;
  document.getElementById('animToggle').checked = false;
}

initTokenUI(rerender);
initSportTab();
initToken3D();
rerender();
