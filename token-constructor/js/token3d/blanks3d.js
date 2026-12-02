// Заготовки 3D-конструктора. Единицы — миллиметры, ось Y вверх,
// начало координат — центр жетона. Толщина 1 мм (ExtrudeGeometry).
import * as THREE from 'three';

// Контур прямоугольника со скруглениями. cw=false — против часовой (внешний),
// cw=true — по часовой (отверстие, как требуют Shape.holes).
export function roundedRectPath(p, cx, cy, w, h, r, cw) {
  const hw = w / 2, hh = h / 2;
  if (!cw) {
    p.moveTo(cx - hw + r, cy - hh);
    p.lineTo(cx + hw - r, cy - hh);
    p.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + r);
    p.lineTo(cx + hw, cy + hh - r);
    p.quadraticCurveTo(cx + hw, cy + hh, cx + hw - r, cy + hh);
    p.lineTo(cx - hw + r, cy + hh);
    p.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - r);
    p.lineTo(cx - hw, cy - hh + r);
    p.quadraticCurveTo(cx - hw, cy - hh, cx - hw + r, cy - hh);
  } else {
    p.moveTo(cx + hw - r, cy - hh);
    p.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + r);
    p.lineTo(cx + hw, cy + hh - r);
    p.quadraticCurveTo(cx + hw, cy + hh, cx + hw - r, cy + hh);
    p.lineTo(cx - hw + r, cy + hh);
    p.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - r);
    p.lineTo(cx - hw, cy - hh + r);
    p.quadraticCurveTo(cx - hw, cy - hh, cx - hw + r, cy - hh);
    p.lineTo(cx + hw - r, cy - hh);
  }
}

function circleHole(cx, cy, r) {
  const p = new THREE.Path();
  p.absarc(cx, cy, r, 0, Math.PI * 2, true); // по часовой — отверстие
  return p;
}

function slotHole(cx, cy, w, h, r) {
  const p = new THREE.Path();
  roundedRectPath(p, cx, cy, w, h, r, true);
  return p;
}

export const BLANKS_3D = [
  {
    id: 'dogtag', name: 'Брелок-жетон', slug: 'zheton', size: '28×50 мм',
    w: 28, h: 50,
    chain: { x: 0, y: 21.6 },
    safe: { x: 12, yTop: 17.6, yBot: -23 },
    probeHole: { x: 0, y: -2.7 }, probeMetal: { x: 0, y: -22.5 },
    buildShape() {
      const s = new THREE.Shape();
      roundedRectPath(s, 0, 0, this.w, this.h, 5, false);
      s.holes.push(slotHole(0, 21.6, 6, 2.6, 1.2)); // прорезь под цепочку
      return s;
    },
  },
  {
    id: 'medallion', name: 'Медальон', slug: 'medalion', size: 'Ø40 мм',
    w: 40, h: 40,
    chain: { x: 0, y: 14 },
    safe: { x: 13, yTop: 9, yBot: -16 },
    probeHole: { x: 0, y: -3.5 }, probeMetal: { x: 0, y: -17.5 },
    buildShape() {
      const s = new THREE.Shape();
      s.absarc(0, 0, 20, 0, Math.PI * 2, false);
      s.holes.push(circleHole(0, 14, 2.6)); // кольцо сверху
      return s;
    },
  },
  {
    id: 'plate', name: 'Пластина', slug: 'plastina', size: '30×45 мм',
    w: 30, h: 45,
    chain: { x: 0, y: 17.4 },
    safe: { x: 12, yTop: 13, yBot: -20 },
    probeHole: { x: 0, y: -3.5 }, probeMetal: { x: 0, y: -21.5 },
    buildShape() {
      const s = new THREE.Shape();
      roundedRectPath(s, 0, 0, this.w, this.h, 4, false);
      s.holes.push(circleHole(0, 17.4, 2.6)); // отверстие под кольцо
      return s;
    },
  },
];

export function getBlank3d(id) {
  return BLANKS_3D.find((b) => b.id === id) || BLANKS_3D[0];
}

// Бокс безопасной зоны: металл ≥ 2 мм от края и от отверстия цепочки.
export function designBox(blank, fill) {
  const s = blank.safe;
  return { cx: 0, cy: (s.yTop + s.yBot) / 2, w: s.x * 2 * fill, h: (s.yTop - s.yBot) * fill };
}
