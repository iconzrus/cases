// Точка входа 3D-таба. ?still=1 — статичный режим для тестов
// (без idle-качания и авто-вращения, камера ставится мгновенно).
import { initStage } from './stage3d.js';
import { initToken3DUI } from './ui3d.js';

export async function initToken3D() {
  try {
    await initStage();
    initToken3DUI();
  } catch (e) {
    const box = document.getElementById('load3d');
    if (box) box.textContent = 'Не удалось загрузить 3D (нет сети?)';
    console.error('token3d init:', e);
  }
}
