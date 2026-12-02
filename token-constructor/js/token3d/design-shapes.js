// Рисунки и надписи → THREE.Shape в мм (ось Y вверх, центр жетона).
// Рисунки: assets/designs/*.svg через SVGLoader (сквозные отверстия).
// Надпись: opentype.js + Google-шрифт Russo One (жирный гротеск с кириллицей)
// + трафаретные перемычки 0,6 мм через «островки» (счётчики букв).
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { loadStencilFont } from './font.js';

export async function loadDesignShapes(design) {
  const res = await fetch(`assets/designs/${design.file}`);
  const { paths } = new SVGLoader().parse(await res.text());
  const shapes = [];
  for (const p of paths) {
    // Tabler-иконки содержат невидимый фон <path fill="none" d="M0 0h24v24..."> —
    // его в прорезь не берём, иначе вырезается весь квадрат.
    const node = p.userData && p.userData.node;
    if (node && node.getAttribute && node.getAttribute('fill') === 'none') continue;
    shapes.push(...SVGLoader.createShapes(p));
  }
  return shapes;
}

function bboxOf(shapes) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of shapes) {
    for (const p of s.extractPoints(24).shape) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

// SVG-координаты (Y вниз) → мм (Y вверх), масштаб под бокс, центр в (cx, cy).
// Реверс контуров возвращает корректную ориентацию после зеркалирования.
export function fitShapes(shapes, box) {
  const bb = bboxOf(shapes);
  const sc = Math.min(box.w / bb.w, box.h / bb.h);
  return shapes.map((s) => {
    const ep = s.extractPoints(24);
    const map = (p) => new THREE.Vector2(
      box.cx + (p.x - (bb.x0 + bb.x1) / 2) * sc,
      box.cy - (p.y - (bb.y0 + bb.y1) / 2) * sc,
    );
    const outer = ep.shape.map(map).reverse();
    const out = new THREE.Shape(outer);
    for (const h of ep.holes) out.holes.push(new THREE.Path(h.map(map).reverse()));
    return out;
  });
}

function wrapLines(font, text, px, maxW, maxLines) {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const space = font.getAdvanceWidth(' ', px);
  const lines = [];
  let cur = [], curW = 0;
  for (const w of words) {
    const ww = font.getAdvanceWidth(w, px);
    if (ww > maxW) return null;
    const add = cur.length ? space + ww : ww;
    if (cur.length && curW + add > maxW) { lines.push(cur); cur = [w]; curW = ww; }
    else { cur.push(w); curW += add; }
  }
  lines.push(cur);
  if (lines.length > maxLines) return null;
  return { lines: lines.map((l) => l.join(' ')), px };
}

// Надпись → фигуры прорези + перемычки. Возвращает { shapes, bridges, px }.
// bridges: {x, y, w} — металлические полосы 0.6 мм через счётчики букв.
export async function textToCut(text, box, maxLines = 3) {
  // «/» и Enter — явный перенос строки: каждая часть — отдельная строка.
  const up = text.toUpperCase().replace(/\s+/g, ' ').trim().slice(0, 12);
  if (!up) return { shapes: [], bridges: [], px: 0 };
  const font = await loadStencilFont();
  if (!font) return { shapes: [], bridges: [], px: 0, noFont: true };
  let res = null, px = 0;
  const parts = up.split('/').map((s) => s.trim()).filter(Boolean).slice(0, maxLines);
  if (parts.length > 1) {
    // Каждая строка целиком вписывается в ширину: уменьшаем кегль, пока не влезут.
    px = Math.min(8, (box.h - (parts.length - 1) * 1.4) / parts.length / 0.9);
    for (let i = 0; i < 12 && !res; i++) {
      const fits = parts.every((line) => font.getAdvanceWidth(line, px) <= box.w);
      if (fits) res = { lines: parts, px }; else px *= 0.9;
    }
  }
  if (!res) {
    px = Math.min(8, (box.h - (maxLines - 1) * 1.4) / maxLines / 0.9);
    for (let i = 0; i < 10 && !res; i++) {
      res = wrapLines(font, up, px, box.w, maxLines);
      if (!res) px *= 0.85;
    }
  }
  if (!res) return { shapes: [], bridges: [], px: 0 };
  // Кегль из целевой высоты прописных ≈ 5 мм: измеряем высоту «А» при 100.
  const capProbe = bboxOf(SVGLoader.createShapes(
    new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${
      font.getPath('А', 0, 0, 100).toPathData(3)}"/></svg>`).paths[0]));
  if (capProbe.h > 0) px = Math.min(px, 5 / (capProbe.h / 100)); // ~5 мм прописные
  res.px = px;
  const shapes = [], bridges = [];
  const lineH = px * 1.2;
  const total = res.lines.length * px + (res.lines.length - 1) * 1.4;
  const yBot = box.yBot !== undefined ? box.yBot : box.cy - box.h / 2; // низ блока надписи
  for (let k = 0; k < res.lines.length; k++) {
    const path = font.getPath(res.lines[k], 0, 0, px);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path d="${path.toPathData(3)}"/></svg>`;
    const lineShapes = SVGLoader.createShapes(new SVGLoader().parse(svg).paths[0]);
    const bb = bboxOf(lineShapes);
    const yTop = yBot + total - k * lineH; // верх строки k (блок прижат к низу бокса)
    for (const s of lineShapes) {
      const ep = s.extractPoints(16);
      const map = (p) => new THREE.Vector2(box.cx - (bb.x0 + bb.x1) / 2 + p.x, yTop - p.y);
      const shape = new THREE.Shape(ep.shape.map(map).reverse());
      // перемычки этой буквы: полоса металла через «островок» (счётчик);
      // ширина — на всю букву + 1,2 мм запаса, чтобы полоса дошла до основной
      // плоскости и островок остался прикреплён (и в 3D, и в файле резки).
      const letterBridges = [];
      for (const h of ep.holes) {
        const pts = h.map(map).reverse();
        shape.holes.push(new THREE.Path(pts));
        // перемычка: горизонтальная полоса металла через «островок»
        let hx0 = 1e9, hx1 = -1e9, hy0 = 1e9, hy1 = -1e9;
        for (const p of pts) {
          hx0 = Math.min(hx0, p.x); hx1 = Math.max(hx1, p.x);
          hy0 = Math.min(hy0, p.y); hy1 = Math.max(hy1, p.y);
        }
        let ox0 = 1e9, ox1 = -1e9;
        for (const p of ep.shape) { ox0 = Math.min(ox0, p.x); ox1 = Math.max(ox1, p.x); }
        const bw = Math.max(hx1 - hx0 + 2.4, (ox1 - ox0) + 1.2);
        const bridge = { x: (hx0 + hx1) / 2, y: (hy0 + hy1) / 2, w: bw };
        bridges.push(bridge);
        letterBridges.push(bridge);
      }
      shape.userData = { bridges: letterBridges };
      shapes.push(shape);
    }
  }
  return { shapes, bridges, px, totalHeight: total };
}
