// Пиксельная проба текущего кадра: мм-координаты жетона → пиксель канваса.
// Используется тестами (свет сквозь прорезь ярче металла).
import * as THREE from 'three';

let renderer = null, camera = null;
const pctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

export function initProbe(r, c) {
  renderer = r;
  camera = c;
}

export function probe(x, y) {
  const v = new THREE.Vector3(x, y, 0.55).project(camera);
  const c = renderer.domElement;
  const px = Math.round((v.x * 0.5 + 0.5) * c.width);
  const py = Math.round((-v.y * 0.5 + 0.5) * c.height);
  pctx.canvas.width = c.width;
  pctx.canvas.height = c.height;
  pctx.drawImage(c, 0, 0);
  const d = pctx.getImageData(px, py, 1, 1).data;
  return [d[0], d[1], d[2]];
}
