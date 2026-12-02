// Сборка геометрии жетона: ExtrudeGeometry (толщина 1 мм, фаска 0.15 мм),
// рисунок и надпись — настоящие сквозные отверстия (Shape.holes).
import * as THREE from 'three';
import { getBlank3d, designBox } from './blanks3d.js';
import { getDesign } from '../catalog.js';
import { loadDesignShapes, fitShapes, textToCut } from './design-shapes.js';
import { loadStencilFont } from './font.js';

const GEO = { depth: 1, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12, bevelSegments: 2, curveSegments: 20 };

export async function buildToken(state) {
  const blank = getBlank3d(state.blankId);
  const font = await loadStencilFont();
  const safe = blank.safe;
  const full = { cx: 0, cy: (safe.yTop + safe.yBot) / 2, w: safe.x * 2, h: safe.yTop - safe.yBot, yBot: safe.yBot };

  // Надпись занимает нижнюю часть безопасной зоны, рисунок — остальное.
  const textRes = state.text ? await textToCut(state.text, full) : { shapes: [], bridges: [], px: 0 };
  const textH = textRes.totalHeight || 0;
  const designFill = state.size / 100;
  let designShapes = [];
  if (state.designId) {
    const design = getDesign(state.designId);
    const box = designBox(blank, designFill);
    if (textH > 0) {
      const lift = (textH + 2) / 2; // сдвигаем центр рисунка вверх
      designShapes = fitShapes(await loadDesignShapes(design),
        { cx: box.cx, cy: box.cy + lift, w: box.w, h: Math.max(6, box.h - textH - 2) });
    } else {
      designShapes = fitShapes(await loadDesignShapes(design), box);
    }
  }

  const shape = blank.buildShape();
  for (const s of [...designShapes, ...textRes.shapes]) shape.holes.push(s);
  const geo = new THREE.ExtrudeGeometry(shape, GEO);
  geo.translate(0, 0, -GEO.depth / 2);

  const designW = state.designId ? designBox(blank, designFill).w * designFill : 0;
  return {
    geo, blank, bridges: textRes.bridges,
    chain: blank.chain,
    designW: designW.toFixed(0),
    textPx: textRes.px,
  };
}
