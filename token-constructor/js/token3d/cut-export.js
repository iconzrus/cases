// Экспорт 2D-геометрии для лазерной резки: SVG (мм, только контуры) и DXF R12.
// В файл идут: внешний контур заготовки + отверстие цепочки + все сквозные
// прорези (рисунок и буквы). Кривые сплющены с точностью ≤0,05 мм (64 деления
// на кривую: хорда окружности Ø40 мм даёт ошибку 0,024 мм).
// Перемычки букв — металл: их полосы вычитаются из прорези (полоса шире буквы,
// поэтому вычитание по горизонтали корректно).

const DIV = 64; // делений на кривую — хордовая ошибка ≤ 0,05 мм
const BRIDGE_H = 0.6; // толщина перемычки, мм

function r6(v) {
  return (Math.round(v * 1e4) / 1e4).toString();
}

// Все замкнутые контуры фигуры: внешний + отверстия, массивы {x, y}.
function loopsOfShape(s) {
  const ep = s.extractPoints(DIV);
  return [ep.shape, ...ep.holes].map((pts) => pts.map((p) => ({ x: p.x, y: p.y })));
}

function dedupe(pts) {
  const out = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.abs(q.x - p.x) > 1e-6 || Math.abs(q.y - p.y) > 1e-6) out.push(p);
  }
  return out;
}

// Квадратурное вычитание полосы перемычки: полоса горизонтальна и шире буквы,
// поэтому из контура достаточно оставить куски выше и ниже полосы.
function clipHalfY(pts, y, keepAbove) {
  const out = [];
  const n = pts.length;
  const inside = (p) => (keepAbove ? p.y >= y : p.y <= y);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) out.push({ x: a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y), y });
  }
  return dedupe(out);
}

function subtractBridges(loop, bridges) {
  let pieces = [loop];
  for (const b of bridges) {
    const next = [];
    for (const pts of pieces) {
      const top = clipHalfY(pts, b.y + BRIDGE_H / 2, true);
      const bot = clipHalfY(pts, b.y - BRIDGE_H / 2, false);
      for (const p of [top, bot]) if (p.length >= 3) next.push(p);
    }
    pieces = next;
  }
  return pieces;
}

// Все контуры резки текущего жетона (мм, ось Y вверх).
export function collectCutLoops(res) {
  const { blank, designShapes, textShapes } = res.cut;
  const loops = [];
  const ep = blank.extractPoints(DIV);
  loops.push(ep.shape); // внешний контур заготовки
  for (const h of ep.holes) loops.push(h); // отверстие под цепочку
  for (const s of designShapes) for (const l of loopsOfShape(s)) loops.push(l);
  for (const s of textShapes) {
    const bridges = (s.userData && s.userData.bridges) || [];
    for (const raw of loopsOfShape(s)) {
      if (!bridges.length) loops.push(raw);
      else for (const piece of subtractBridges(raw, bridges)) loops.push(piece);
    }
  }
  return loops;
}

// SVG: миллиметры, viewBox в мм, только контуры (stroke), без заливки.
export function buildCutSvg(res) {
  const w = res.blank.w, h = res.blank.h;
  const map = (p) => `${r6(p.x + w / 2)} ${r6(h / 2 - p.y)}`; // Y вниз, как в SVG
  const paths = collectCutLoops(res)
    .map((pts) => `<path d="M ${pts.map(map).join(' L ')} Z"/>`)
    .join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${r6(w)}mm" height="${r6(h)}mm" `
    + `viewBox="0 0 ${r6(w)} ${r6(h)}">\n`
    + `  <g fill="none" stroke="#000" stroke-width="0.1">\n  ${paths}\n  </g>\n</svg>\n`;
}

// DXF R12 ASCII: замкнутые LWPOLYLINE на слое CUT, единицы — мм ($INSUNITS 4).
export function buildCutDxf(res) {
  const out = [
    '0', 'SECTION', '2', 'HEADER',
    '9', '$INSUNITS', '70', '4',
    '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES',
  ];
  for (const pts of collectCutLoops(res)) {
    out.push('0', 'LWPOLYLINE', '8', 'CUT', '90', String(pts.length), '70', '1');
    for (const p of pts) out.push('10', r6(p.x), '20', r6(p.y));
  }
  out.push('0', 'ENDSEC', '0', 'EOF');
  return out.join('\n') + '\n';
}

// Короткие латинские имена для файла: заготовка + размер + рисунок.
const DESIGN_SLUGS = {
  paw: 'lapa', butterfly: 'babochka', fishbone: 'rybka', heart: 'serdce',
  star: 'zvezda', starArmy: 'zvezda', crown: 'korona', clover: 'klever',
  medal: 'medal', trophy: 'kubok', barbell: 'shtanga',
};

export function cutFileBase(res, designId) {
  const size = res.blank.size.replace(/×/g, 'x').replace(/Ø/g, 'd')
    .replace(/\s*мм/g, '').replace(/\s+/g, '');
  const parts = [res.blank.slug || res.blank.id, size];
  if (designId) parts.push(DESIGN_SLUGS[designId] || designId);
  return parts.join('_');
}
