// Материалы и окружение: MeshPhysicalMaterial (metalness 1), RoomEnvironment
// через PMREMGenerator, ACESFilmic tone mapping, sRGB. Сталь — брашированная
// текстура шероховатости на canvas + anisotropy.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function brushedTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#b8b8b8';
  x.fillRect(0, 0, 512, 512);
  // Бесшовность: каждый штрих рисуется ещё и с копиями, сдвинутыми на размер
  // тайла по X и Y, — края тайла совпадают, шва при RepeatWrapping нет.
  const S = 512;
  const streak = (x0, y, len, w, l, a) => {
    for (const dx of [0, -S, S]) for (const dy of [0, -S, S]) {
      x.strokeStyle = `rgba(${l},${l},${l},${a})`;
      x.lineWidth = w;
      x.beginPath();
      x.moveTo(x0 - len / 2 + dx, y + dy);
      x.lineTo(x0 + len / 2 + dx, y + dy);
      x.stroke();
    }
  };
  // Длинные горизонтальные штрихи.
  for (let i = 0; i < 1400; i++) {
    streak(Math.random() * S, Math.random() * S, 60 + Math.random() * 240,
      0.6 + Math.random() * 1.0, (125 + Math.random() * 125) | 0, 0.3);
  }
  // Короткие тонкие штрихи поверх — мелкое браширование.
  for (let i = 0; i < 1100; i++) {
    streak(Math.random() * S, Math.random() * S, 8 + Math.random() * 40,
      0.5 + Math.random() * 0.7, (100 + Math.random() * 150) | 0, 0.22);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // UV экструзии — в мм: один тайл ≈ 22 мм, штрихи ≈ 0.02–0.07 мм.
  t.repeat.set(1 / 22, 1 / 22);
  t.anisotropy = 8;
  return t;
}

// Анизотропная брашированная сталь: тонкие горизонтальные штрихи + лёгкий шум,
// чтобы блик «полосил» при вращении (roughnessMap для стали, золота, чёрного).
export function makeMaterials(brushed) {
  const phys = (extra) => new THREE.MeshPhysicalMaterial({
    metalness: 1, roughnessMap: brushed, bumpMap: brushed, bumpScale: 0.08,
    clearcoat: 0.1, clearcoatRoughness: 0.35,
    ...extra,
  });
  return {
    // Светлая контрастная сталь как в референсе: светлый базовый цвет, низкая
    // шероховатость и сильная анизотропия дают яркую бегущую полосу блика
    // на грани при вращении; clearcoat подсвечивает фаски.
    steel: phys({ color: 0xd2d7dc, roughness: 0.21, anisotropy: 0.8, envMapIntensity: 1.5, clearcoat: 0.2, clearcoatRoughness: 0.25 }),
    black: phys({ color: 0x23262c, roughness: 0.42, anisotropy: 0.4, envMapIntensity: 1.2 }),
    gold: phys({ color: 0xd4af37, roughness: 0.28, anisotropy: 0.45, envMapIntensity: 1.2 }),
    chain: phys({ color: 0xc7ccd3, roughness: 0.3, envMapIntensity: 1.1 }),
  };
}

export function setupRenderer(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0; // ярче, как в референсе: светлая сталь, белые блики на фасках
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}

// Фон-градиент для задника (canvas → CanvasTexture).
export function gradientTexture(stops, w = 8, h = 256) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, h);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Радиальный градиент (тёмный графит в центре → чёрные углы) для задника.
export function radialTexture(stops, size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.72);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Мягкая прямоугольная панель света за жетоном: яркое ядро с быстрым спадом
// к краям — прорези читаются светом, а панель не раздувается в белое пятно.
export function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 12, 128, 128, 128);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, '#f0f2f3');
  g.addColorStop(0.65, 'rgba(155,160,165,0.45)');
  g.addColorStop(0.88, 'rgba(75,79,85,0.08)');
  g.addColorStop(1, 'rgba(60,64,70,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
