// Гончарная «Круг»: живая 3D-ваза (three r170, без внешних зависимостей кроме ./vendor/three.module.js)
import * as THREE from './vendor/three.module.js';

export const MAX_R = 0.55;          // наибольший разрешённый радиус (мир. ед.)
export const MIN_R = 0.16 * MAX_R;  // нижняя граница радиуса
const SEG = 160, RINGS = 48, ROWS = 140;

function hermite(ctrl, n = 48) {
  const m = ctrl.length, out = new Float32Array(n), tan = new Array(m);
  for (let i = 0; i < m; i++) {
    const a = ctrl[Math.max(0, i - 1)], b = ctrl[Math.min(m - 1, i + 1)];
    tan[i] = (b[1] - a[1]) / Math.max(1e-6, b[0] - a[0]);
  }
  for (let k = 0; k < n; k++) {
    const u = k / (n - 1);
    let i = 0; while (i < m - 2 && u > ctrl[i + 1][0]) i++;
    const u0 = ctrl[i][0], r0 = ctrl[i][1], u1 = ctrl[i + 1][0], r1 = ctrl[i + 1][1];
    const t = Math.min(1, Math.max(0, (u - u0) / (u1 - u0)));
    const t2 = t * t, t3 = t2 * t, du = u1 - u0;
    const v = (2 * t3 - 3 * t2 + 1) * r0 + (t3 - 2 * t2 + t) * du * tan[i]
      + (-2 * t3 + 3 * t2) * r1 + (t3 - t2) * du * tan[i + 1];
    out[k] = Math.min(MAX_R, Math.max(MIN_R, v));
  }
  return out;
}

// Полуширины вазы из clay.png (сверху вниз, ед. исходника при высоте 1070)
const VASE_HW = [212, 189, 170, 175, 184, 203, 227, 252, 271, 280, 292, 300, 297, 296];

function makePresets() {
  const vc = VASE_HW.slice().reverse().map((v, i) => [i / (VASE_HW.length - 1), v / 1070]);
  return {
    vase: { h: 1.0, r: hermite(vc) },
    jug: { h: 1.12, r: hermite([[0, 0.205], [0.12, 0.265], [0.3, 0.305], [0.45, 0.3], [0.6, 0.245],
      [0.75, 0.17], [0.86, 0.145], [0.94, 0.175], [1, 0.205]]) },
    bowl: { h: 0.62, r: hermite([[0, 0.17], [0.1, 0.235], [0.35, 0.315], [0.65, 0.365], [0.88, 0.385], [1, 0.39]]) },
    bottle: { h: 1.42, r: hermite([[0, 0.185], [0.08, 0.215], [0.3, 0.235], [0.55, 0.225], [0.68, 0.185],
      [0.78, 0.105], [0.86, 0.078], [0.94, 0.08], [1, 0.095]]) },
  };
}
export const PRESETS = makePresets();

export const GLAZES = { cobalt: '#4056ad', celadon: '#8fb7a0', milk: '#f1ece0', copper: '#9b3c33' };

// диаметр круга 2.6 диаметра вазы-пресета; размер одинаков при смене пресета
const WHEEL_R = (() => { let m = 0; for (const v of PRESETS.vase.r) m = Math.max(m, v); return 2.6 * m; })();
const SHELF_R = 0.46;

function sampleRings(r, v) {
  const n = r.length, x = Math.min(Math.max(v, 0), 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(x)), t = x - i;
  const p0 = r[Math.max(0, i - 1)], p1 = r[i], p2 = r[i + 1], p3 = r[Math.min(n - 1, i + 2)];
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
    + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// Профиль сечения вращения: дно -> наружная стенка -> скруглённый венчик -> внутренняя стенка -> дно внутри.
// Возвращает массивы rr, yy по ROWS точкам; iInner — признак внутренней поверхности (0 наружа/дно, .5 венчик, 1 внутри).
function buildPath(r48, h, rr, yy, inner) {
  const tOf = (R) => clamp(0.11 * R, 0.014 * h, 0.045 * h);
  const Rg = (v) => Math.max(0.012, sampleRings(r48, v));
  const rTop = Rg(1), tTop = Math.max(0.008, tOf(rTop)), rl = 0.5 * tTop;
  const yTopWall = Math.max(0.05 * h, h - rl);
  const segs = []; // список сегментов: массив [r, y, inner]
  const bottomN = 10, outerN = 64, lipN = 12, innerN = 44, floorN = 10;
  const push = (r, y, inn) => { segs.push([Math.max(0, r), y, inn]); };

  // 1) наружное дно (квадратичная дуга от центра к стенке)
  const r0 = Rg(0);
  for (let i = 0; i < bottomN; i++) {
    const t = i / bottomN, a = 1 - t;
    push(a * a * 0 + 2 * a * t * (0.97 * r0) + t * t * r0, t * t * 0.028 * h, 0);
  }
  // 2) наружная стенка
  for (let i = 0; i < outerN; i++) {
    const v = i / (outerN - 1);
    push(Rg(v), lerp(0.028 * h, yTopWall, v), 0);
  }
  // 3) венчик: полуокружность радиуса rl
  const yc = yTopWall, rc = Math.max(0.006, rTop - rl);
  for (let i = 0; i < lipN; i++) {
    const a = Math.PI * i / (lipN - 1);
    push(rc + rl * Math.cos(a), yc + rl * Math.sin(a) * (rl / Math.max(rl, 1e-4)), 0.5);
  }
  // 4) внутренняя стенка вниз до внутреннего дна
  const tb = 0.09 * h, yIn = Math.max(0.06 * h, h - rl);
  const Ri = (y) => { const R = Rg(clamp((y - 0.028 * h) / Math.max(1e-4, yTopWall - 0.028 * h), 0, 1)); return Math.max(0.02 * h, R - Math.max(tOf(R), rl)); };
  for (let i = 0; i < innerN; i++) {
    const y = lerp(yIn, tb, i / (innerN - 1));
    push(Ri(y), y, 1);
  }
  // 5) внутреннее дно к оси
  const ri = Ri(tb);
  for (let i = 0; i < floorN; i++) push(ri * (1 - (i + 1) / floorN) * 1.0, tb, 1);

  // равномерная переразбивка по длине дуги, но по фиксированным долям рядов
  const counts = [bottomN, outerN, lipN, innerN, floorN];
  const lens = counts.map((_, s) => {
    let L = 0, st = 0; for (let c = 0; c < s; c++) st += counts[c];
    for (let i = 1; i < counts[s]; i++) {
      const a = segs[st + i - 1], b = segs[st + i];
      L += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    return L;
  });
  const tot = lens.reduce((a, b) => a + b, 0);
  const alloc = counts.map((_, s) => Math.max(1, Math.round(counts[s] * ROWS / counts.reduce((a, b) => a + b, 0))));
  // подгонка суммы к ROWS
  let sum = alloc.reduce((a, b) => a + b, 0), guard = 0;
  while (sum !== ROWS && guard++ < 200) {
    let big = 0; for (let s = 1; s < alloc.length; s++) if (alloc[s] > alloc[big]) big = s;
    if (sum > ROWS) alloc[big]--, sum--; else alloc[sum % 2 ? 1 : 3]++, sum++;
    if (alloc.some((a) => a < 1)) break;
  }
  let o = 0, st = 0;
  for (let s = 0; s < counts.length; s++) {
    const n = alloc[s], last = s === counts.length - 1;
    for (let k = 0; k < n; k++) {
      const idx = k / (last ? Math.max(1, n - 1) : n);
      const f = idx * (counts[s] - 1), i0 = Math.floor(f), ft = f - i0, i1 = Math.min(counts[s] - 1, i0 + 1);
      const a = segs[st + i0], b = segs[st + i1];
      rr[o] = Math.max(0, lerp(a[0], b[0], ft)); yy[o] = lerp(a[1], b[1], ft); inner[o] = a[2]; o++;
    }
    st += counts[s];
  }
}

// ---------- шейдер глины / керамики / глазури (инъекции в MeshPhysicalMaterial) ----------
const CLAY_VERT_PARS = `
uniform float uHeight;
attribute float aTheta;
attribute float aInner;
varying float vClayY;
varying float vTheta;
varying float vInner;
varying vec3 vTanV;
`;
const CLAY_VERT_MAIN = `
  vClayY = position.y / uHeight;
  vTheta = aTheta;
  vInner = aInner;
  vTanV = normalize(normalMatrix * vec3(-sin(aTheta * 6.2831853), 0.0, cos(aTheta * 6.2831853)));
`;
const CLAY_FRAG_PARS = `
uniform float uHeight, uDryMix, uCeramicMix, uFrontier, uGlowStrength, uGlowDim, uHoverY, uHoverAmt, uBump;
uniform vec3 uWet, uDry, uCeramic, uGlazeColor, uGlowColor;
uniform sampler2D uClayTex, uGlazeTex;
varying float vClayY;
varying float vTheta;
varying float vInner;
varying vec3 vTanV;
float gEdge;
float gRim;
float gGlaze;
float gSlope;
float _kss(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float _kg(float y, float c, float w){ float d = (y - c) / w; return exp(-d * d); }
`;
const CLAY_FRAG_COLOR = `
  vec2 _uv = vec2(vTheta, vClayY);
  vec2 _dx = dFdx(_uv), _dy = dFdy(_uv);
  vec4 _ct = textureGrad(uClayTex, _uv, _dx, _dy);
  vec4 _gt = textureGrad(uGlazeTex, _uv, _dx, _dy);
  float _blot = _ct.r * 1.6;
  float _slipAmt = _ct.g;
  float _ky = vClayY, _kt = vTheta * 6.28318530718;
  float _rph = 6.28318530718 * (_ky * 44.0 + vTheta);
  float _ph = _rph + 0.16 * sin(2.0 * _kt + _ky * 6.0);
  float _pt = 0.5 + 0.5 * sin(_kt + _ky * 4.5 + 0.6);
  float _kside = _kss(0.10, 0.45, 0.5 + 0.5 * cos(_kt - 0.9));
  float _kamp = 0.12 + 0.62 * _kss(0.32, 0.74, _pt) + _kside * (0.78 * _kg(_ky, 0.30, 0.028)
    + 0.70 * _kg(_ky, 0.52, 0.022) + 0.60 * _kg(_ky, 0.67, 0.026) + 0.52 * _kg(_ky, 0.84, 0.020));
  gSlope = _kamp * (cos(_ph) + 0.35 * cos(2.0 * _ph + 0.5)) * 10.5;
  float _ring = 0.5 + 0.5 * cos(_rph);
  float _front = uFrontier + (_gt.g - 0.5) * 0.25;
  gGlaze = smoothstep(_front - 0.010, _front + 0.010, vClayY);
  float _eB = exp(-pow((vClayY - _front - 0.006) / 0.014, 2.0));
  vec3 _base = mix(uWet, uDry, uDryMix);
  _base *= 0.90 + 0.20 * _blot;
  _base = mix(_base, uCeramic * (0.88 + 0.24 * _blot), uCeramicMix);
  _base = mix(_base, vec3(0.62, 0.47, 0.34), _slipAmt * 0.30 * (1.0 - gGlaze));
  _base *= 0.95 + 0.05 * _ring;
  vec3 _glz = uGlazeColor * (0.72 + 0.46 * _gt.r) * (1.0 + 0.16 * _ring);
  _glz *= 1.0 - 0.22 * _eB;
  float _rim = _gt.a;
  _glz = mix(_glz, vec3(0.135, 0.070, 0.040), _rim);
  _base = mix(_base, _glz, gGlaze);
  float _hover = exp(-pow((vClayY - uHoverY) / 0.05, 2.0)) * uHoverAmt * (1.0 - 0.7 * gGlaze);
  _base = mix(_base, _base * 1.24 + vec3(0.05, 0.045, 0.035), _hover);
  _base *= 1.0 - 0.52 * uGlowDim;
  diffuseColor.rgb = _base;
  gEdge = _eB * gGlaze * (1.0 - 0.5 * smoothstep(0.95, 1.0, vClayY));
  gRim = _rim * gGlaze;
`;
const CLAY_FRAG_GLOW = `
  {
    float _fres = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
    float _vol = 0.38 + 0.62 * smoothstep(0.0, 0.85, _fres);
    float _grv = 0.86 + 0.14 * _ring;
    float _throat = vInner * smoothstep(0.40, 1.0, vClayY);
    float _low = smoothstep(0.55, 0.0, vClayY);
    vec3 _gc = uGlowColor * mix(vec3(1.0), vec3(0.72, 0.34, 0.16), 0.75 * _low);
    _gc *= 1.0 + 0.16 * _throat + 0.08 * smoothstep(0.82, 1.0, vClayY);
    totalEmissiveRadiance += _gc * uGlowStrength * _vol * _grv;
  }
`;
const CLAY_FRAG_ROUGH = `
  roughnessFactor = mix(mix(0.40, 0.88, uDryMix), 0.82, uCeramicMix);
  float _glzR = 0.075 + 0.11 * gEdge + 0.05 * _gt.b;
  roughnessFactor = mix(roughnessFactor, _glzR, gGlaze);
  roughnessFactor = mix(roughnessFactor, 0.72, gRim);
`;
const CLAY_FRAG_BUMP = `
  {
    float _slope = gSlope + gEdge * 5.0;
    vec3 _merid = normalize(cross(vTanV, normal));
    normal = normalize(normal - _merid * _slope * uBump * (1.0 - gGlaze) * (1.0 - gRim));
  }
`;
const CLAY_FRAG_CC = `
  #ifdef USE_CLEARCOAT
    material.clearcoat *= gGlaze * (1.0 - 0.30 * smoothstep(0.92, 1.0, vClayY)) * (1.0 - gRim);
    material.clearcoatRoughness = max(0.06, material.clearcoatRoughness + 0.16 * gEdge);
  #endif
`;

function makeClayMaterial() {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.40, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06,
    envMapIntensity: 0.85, shadowSide: THREE.FrontSide,
  });
  const u = {
    uHeight: { value: 1 }, uDryMix: { value: 0 }, uCeramicMix: { value: 0 },
    uFrontier: { value: 1.25 }, uGlowStrength: { value: 0 }, uGlowDim: { value: 0 }, uHoverY: { value: 0.5 },
    uHoverAmt: { value: 0 }, uBump: { value: 0.015 },
    uWet: { value: new THREE.Color('#816953') }, uDry: { value: new THREE.Color('#b9a692') },
    uCeramic: { value: new THREE.Color('#bb9180') }, uGlazeColor: { value: new THREE.Color(GLAZES.cobalt) },
    uGlowColor: { value: new THREE.Color().setRGB(0, 0, 0) },
    uClayTex: { value: null }, uGlazeTex: { value: null },
  };
  mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + CLAY_VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + CLAY_VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + CLAY_FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + CLAY_FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + CLAY_FRAG_ROUGH)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + CLAY_FRAG_BUMP)
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n  clearcoatNormal = normal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + CLAY_FRAG_GLOW)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + CLAY_FRAG_CC);
  };
  mat.customProgramCacheKey = () => 'krug-clay-v3';
  return mat;
}

// seeded PRNG: детерминированные текстуры
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// --- PCF-тень: ровно 9 выборок вместо 17 у PCFSoftShadowMap ---
(function patchShadowChunk() {
  try {
    const sc = THREE.ShaderChunk;
    if (!sc || !sc.shadowmap_pars_fragment || sc.shadowmap_pars_fragment.indexOf('/*krug9*/') >= 0) return;
    const src = sc.shadowmap_pars_fragment;
    const a = src.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
    const b = src.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
    if (a < 0 || b < 0 || b <= a) return;
    const rep = `#elif defined( SHADOWMAP_TYPE_PCF_SOFT ) /*krug9*/
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
      float r = shadowRadius;
      vec2 uv = shadowCoord.xy;
      shadow = (
        texture2DCompare( shadowMap, uv + vec2( - texelSize.x * r, - texelSize.y * r ), shadowCoord.z ) +
        texture2DCompare( shadowMap, uv + vec2( 0.0, - texelSize.y * r ), shadowCoord.z ) +
        texture2DCompare( shadowMap, uv + vec2( texelSize.x * r, - texelSize.y * r ), shadowCoord.z ) +
        texture2DCompare( shadowMap, uv + vec2( - texelSize.x * r, 0.0 ), shadowCoord.z ) +
        texture2DCompare( shadowMap, uv, shadowCoord.z ) +
        texture2DCompare( shadowMap, uv + vec2( texelSize.x * r, 0.0 ), shadowCoord.z ) +
        texture2DCompare( shadowMap, uv + vec2( - texelSize.x * r, texelSize.y * r ), shadowCoord.z ) +
        texture2DCompare( shadowMap, uv + vec2( 0.0, texelSize.y * r ), shadowCoord.z ) +
        texture2DCompare( shadowMap, uv + vec2( texelSize.x * r, texelSize.y * r ), shadowCoord.z )
      ) * ( 1.0 / 9.0 );
    `;
    sc.shadowmap_pars_fragment = src.slice(0, a) + rep + src.slice(b);
  } catch (e) { /* */ }
})();

// Запекание статичных рисунков глины/глазури в текстуры (theta x y, бесшовно по кругу).
const _ss = (a, b, x) => { let t = (x - a) / (b - a); t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function _blob2(px, py, cx, cy, r) {
  let dx = px - cx; dx -= Math.floor(dx + 0.5); const dy = py - cy;
  return Math.exp(-(dx * dx + dy * dy) / (r * r));
}
let _baked = null;
function getBaked() {
  if (_baked) return _baked;
  const TAU = Math.PI * 2;
  // A (1024x512): R = blot/1.6, G = slipAmt, B = 0.5 + bumpSlope/64, A = ring01
  const WA = 1024, HA = 512;
  // Сырые байты, не canvas: 2D-canvas умножает RGB на альфу и теряет цвет там, где альфа около нуля.
  const da = new Uint8Array(WA * HA * 4);
  const g30 = (y) => Math.exp(-Math.pow((y - 0.30) / 0.028, 2)), g52 = (y) => Math.exp(-Math.pow((y - 0.52) / 0.022, 2));
  const g67 = (y) => Math.exp(-Math.pow((y - 0.67) / 0.026, 2)), g84 = (y) => Math.exp(-Math.pow((y - 0.84) / 0.020, 2));
  for (let ry = 0; ry < HA; ry++) {
    const y = (ry + 0.5) / HA;
    const streakBand = Math.exp(-Math.pow((y - 0.47) / 0.024, 2));
    const e30 = g30(y), e52 = g52(y), e67 = g67(y), e84 = g84(y);
    for (let cx = 0; cx < WA; cx++) {
      const th = (cx + 0.5) / WA, t = th * TAU;
      const bA = _blob2(th, y, 0.20, 0.68, 0.17), bB = _blob2(th, y, 0.72, 0.32, 0.21), bC = _blob2(th, y, 0.50, 0.86, 0.13);
      const blot = 0.5 + 0.42 * (bA - bB) + 0.30 * bC;
      const streak = streakBand * _ss(0.06, 0.13, th) * _ss(0.55, 0.46, th)
        * (1 - _ss(0.27, 0.315, th) * _ss(0.365, 0.32, th));
      const sl1 = 0.5 + 0.5 * Math.sin(y * 78 + 0.9 * Math.sin(t + 1.3) + 0.5 * Math.sin(3 * t + 2.0));
      const sl2 = 0.5 + 0.5 * Math.sin(y * 31 + 1.7 * Math.sin(2 * t + 0.4));
      const slip = _ss(0.58, 0.95, sl1) * (0.30 + 0.70 * _ss(0.25, 0.8, sl2));
      const slipAmt = Math.min(1, Math.max(0, 0.5 * slip + 0.6 * streak + 0.25 * bC + 0.3 * bA));
      const pt = 0.5 + 0.5 * Math.sin(t + y * 4.5 + 0.6);
      const side = _ss(0.10, 0.45, 0.5 + 0.5 * Math.cos(t - 0.9));
      const amp = 0.12 + 0.62 * _ss(0.32, 0.74, pt) + side * (0.78 * e30 + 0.70 * e52 + 0.60 * e67 + 0.52 * e84);
      const ringPh = TAU * (y * 44 + th);                 // целое число оборотов: кольца смыкаются без шва
      const ph = ringPh + 0.16 * Math.sin(2 * t + y * 6);
      const slope = amp * (Math.cos(ph) + 0.35 * Math.cos(2 * ph + 0.5)) * 10.5;
      const ring = 0.5 + 0.5 * Math.cos(ringPh);
      const o = (ry * WA + cx) * 4;
      da[o] = Math.max(0, Math.min(255, Math.round(blot / 1.6 * 255)));
      da[o + 1] = Math.max(0, Math.min(255, Math.round(slipAmt * 255)));
      da[o + 2] = Math.max(0, Math.min(255, Math.round((0.5 + Math.max(-0.5, Math.min(0.5, slope / 64))) * 255)));
      da[o + 3] = Math.max(0, Math.min(255, Math.round(ring * 255)));
    }
  }
  // B (512x512): R = glzN, G = 0.5 + drip/0.25, B = roughVar, A = rim
  const WB = 512, HB = 512;
  const db = new Uint8Array(WB * HB * 4);
  for (let ry = 0; ry < HB; ry++) {
    const y = (ry + 0.5) / HB;
    const rim = _ss(0.968, 0.982, y) * (1 - 0.3 * _ss(0.993, 1.0, y));
    for (let cx = 0; cx < WB; cx++) {
      const th = (cx + 0.5) / WB, t = th * TAU;
      const glzN = 0.5 + 0.5 * (0.55 * Math.sin(3 * t + y * 14 + 0.7) + 0.30 * Math.sin(7 * t - y * 19 + 2.1)
        + 0.15 * Math.sin(11 * t + y * 29 + 4.0));
      const drip = 0.040 * Math.sin(3 * t + 0.6) + 0.024 * Math.sin(7 * t + 2.4) + 0.014 * Math.sin(13 * t + 5.1) + 0.008 * Math.sin(23 * t + 1.7);
      const rv = 0.5 + 0.5 * Math.sin(6 * t + y * 61);
      const o = (ry * WB + cx) * 4;
      db[o] = Math.max(0, Math.min(255, Math.round(glzN * 255)));
      db[o + 1] = Math.max(0, Math.min(255, Math.round((0.5 + drip / 0.25) * 255)));
      db[o + 2] = Math.max(0, Math.min(255, Math.round(rv * 255)));
      db[o + 3] = Math.max(0, Math.min(255, Math.round(rim * 255)));
    }
  }
  _baked = { clay: { data: da, w: WA, h: HA }, glaze: { data: db, w: WB, h: HB } };
  return _baked;
}
function makeBakedTexture(b, aniso) {
  const t = new THREE.DataTexture(b.data, b.w, b.h, THREE.RGBAFormat);
  t.flipY = false;
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

function makeWheelTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'), R = rng(7);
  x.fillStyle = '#8c7d6e'; x.fillRect(0, 0, 512, 512);
  const g0 = x.createRadialGradient(256, 256, 12, 256, 256, 256);
  g0.addColorStop(0, 'rgba(182,166,148,0.50)'); g0.addColorStop(0.55, 'rgba(148,132,114,0.32)');
  g0.addColorStop(1, 'rgba(104,90,78,0.55)');
  x.fillStyle = g0; x.beginPath(); x.arc(256, 256, 256, 0, 6.2832); x.fill();
  // тонкие концентрические кольца, смазанные рукой: светлые и тёмные дуги
  for (let r = 18; r < 248; r += 1.6 + R() * 3.2) {
    const light = R() > 0.42, v = light ? 170 + R() * 52 : 80 + R() * 42;
    const a0 = R() * 6.2832, a1 = a0 + 0.7 + R() * 5.4;
    x.beginPath(); x.arc(256, 256, r, a0, a1);
    x.strokeStyle = `rgba(${v + 5 | 0},${v | 0},${v - 5 | 0},${0.10 + R() * 0.28})`;
    x.lineWidth = 0.7 + R() * 1.6; x.stroke();
  }
  for (let i = 0; i < 90; i++) { // размазанный шликер: широкие светлые дуги
    const a0 = R() * 6.2832, a1 = a0 + 0.25 + R() * 0.9, r = 16 + R() * 226, w = 172 + R() * 50 | 0;
    x.beginPath(); x.arc(256, 256, r, a0, a1);
    x.strokeStyle = `rgba(${w + 12 | 0},${w + 4 | 0},${w - 10 | 0},${0.10 + R() * 0.24})`;
    x.lineWidth = 1.5 + R() * 6; x.stroke();
  }
  x.beginPath(); x.arc(256, 256, 250, 0, 6.2832); x.strokeStyle = '#4a3a2f'; x.lineWidth = 8; x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function makeReflTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  x.save(); x.translate(64, 0); x.scale(0.36, 1);
  const g = x.createRadialGradient(0, 0, 8, 0, 0, 250);
  g.addColorStop(0, 'rgba(150,116,86,0.50)'); g.addColorStop(0.45, 'rgba(126,96,72,0.24)');
  g.addColorStop(1, 'rgba(100,76,56,0)');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, 250, 0, 6.2832); x.fill(); x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeShelfTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), R = rng(19);
  x.fillStyle = '#231a15'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const g = 20 + R() * 44 | 0;
    x.fillStyle = `rgba(${g + 8},${g},${g - 4},${0.25 + R() * 0.4})`;
    x.fillRect(R() * 256, R() * 256, 1 + R() * 3, 1 + R() * 3);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Маленькое окружение кодом: тёмная комната и одно большое окно слева (вытянутый блик на глазури)
function makeEnvironment(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20),
    new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.05, 0.03, 0.022), side: THREE.BackSide }));
  s.add(room);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 7.8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(7.5, 6.4, 5.0) }));
  win.position.set(-9.5, 1.6, 0.6); win.rotation.y = Math.PI / 2; s.add(win);
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(8, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.28, 0.20, 0.14) }));
  floorGlow.position.set(-3, -5.8, 0); floorGlow.rotation.x = -Math.PI / 2; s.add(floorGlow);
  const rt = pm.fromScene(s, 0.03);
  s.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  pm.dispose();
  return rt.texture;
}

export function createVase(canvas, opts = {}) {
  const mode = opts.mode === 'kiln' ? 'kiln' : 'sculpt';
  const reduced = !!opts.reduced;
  const TAU = Math.PI * 2;

  const startShape = (() => {
    const s = opts.shape;
    if (s && s.r && s.r.length === RINGS) return { h: +s.h || 1, r: Float32Array.from(s.r) };
    const p = PRESETS[s && PRESETS[s] ? s : 'vase'];
    return { h: p.h, r: Float32Array.from(p.r) };
  })();

  const fail = () => {
    const sh = startShape;
    return { ok: false, getShape: () => ({ h: sh.h, r: Float32Array.from(sh.r) }), setShape() {}, setStage() {},
      setGlaze() {}, setActive() {}, render() {}, snapshot: () => '', onChange() {}, onFirstTouch() {},
      resize() {}, destroy() {} };
  };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true,
      preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!renderer.getContext()) return fail();
  } catch (e) { return fail(); }

  renderer.setPixelRatio(Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.environment = makeEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 80);

  // свет: жёсткий тёплый ключевой слева сверху, слабый холодный заполняющий
  const KEY_I = 2.45, FILL_I = 0.55, HEMI_I = 0.30;
  const key = new THREE.DirectionalLight('#ffeedd', KEY_I);
  key.position.set(-2.4, 3.6, 2.0);
  key.target.position.set(0, 0.45, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -1.3; key.shadow.camera.right = 1.3;
  key.shadow.camera.top = 1.6; key.shadow.camera.bottom = -1.2;
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 9;
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.012; key.shadow.radius = 1.4;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight('#a9bdd8', FILL_I);
  fill.position.set(2.8, 1.3, 1.6); scene.add(fill);
  const hemi = new THREE.HemisphereLight('#c7bdb2', '#2e2620', HEMI_I); scene.add(hemi);
  const glowLight = new THREE.PointLight('#ff7a26', 0, 2.6, 1.8);
  glowLight.position.set(0, 0.45, 0.08); scene.add(glowLight);

  // ---------- геометрия вазы ----------
  const NV = ROWS * (SEG + 1);
  const posAttr = new THREE.BufferAttribute(new Float32Array(NV * 3), 3);
  const nrmAttr = new THREE.BufferAttribute(new Float32Array(NV * 3), 3);
  const aTheta = new Float32Array(NV), aInner = new Float32Array(NV);
  for (let i = 0; i < ROWS; i++) for (let j = 0; j <= SEG; j++) aTheta[i * (SEG + 1) + j] = j / SEG;
  const idx = new Uint16Array((ROWS - 1) * SEG * 6);
  { let k = 0; for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < SEG; j++) {
    const a = i * (SEG + 1) + j, b = a + SEG + 1;
    idx[k++] = a; idx[k++] = b; idx[k++] = a + 1;
    idx[k++] = b; idx[k++] = b + 1; idx[k++] = a + 1;
  } }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', posAttr); geo.setAttribute('normal', nrmAttr);
  geo.setAttribute('aTheta', new THREE.BufferAttribute(aTheta, 1));
  geo.setAttribute('aInner', new THREE.BufferAttribute(aInner, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 4);

  const clayMat = makeClayMaterial();
  const U = clayMat.userData.u;
  const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const baked = getBaked();
  const clayTex = makeBakedTexture(baked.clay, ANISO);
  const glazeTex = makeBakedTexture(baked.glaze, ANISO);
  U.uClayTex.value = clayTex; U.uGlazeTex.value = glazeTex;
  const vase = new THREE.Mesh(geo, clayMat);
  vase.castShadow = true; vase.receiveShadow = false; vase.frustumCulled = false;

  // круг под вазой: плоский металлический диск, серо-бурый, кольца шликера
  const wheelTex = makeWheelTexture();
  wheelTex.anisotropy = ANISO;
  const wheelTop = new THREE.MeshStandardMaterial({ map: wheelTex, bumpMap: wheelTex, bumpScale: 0.8,
    metalness: 0.32, roughness: 0.34, envMapIntensity: 1.15 });
  const wheelDark = new THREE.MeshStandardMaterial({ color: '#4a3b30', metalness: 0.4, roughness: 0.5 });
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.985, 0.055, 96, 1, false), [wheelDark, wheelTop, wheelDark]);
  wheel.position.y = -0.0275; wheel.receiveShadow = true; wheel.castShadow = false;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.013, 8, 96),
    new THREE.MeshStandardMaterial({ color: '#5a4738', metalness: 0.45, roughness: 0.4 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.0;
  const wheelG = new THREE.Group(); wheelG.add(wheel, rim);

  // слабое отражение вазы на мокром металле (плоское пятно на диске перед вазой, не вращается)
  const refl = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62),
    new THREE.MeshBasicMaterial({ map: makeReflTexture(), transparent: true, opacity: 0.72, depthWrite: false }));
  refl.rotation.x = -Math.PI / 2; refl.position.set(0, 0.004, 0.36); refl.renderOrder = 2;
  scene.add(refl);

  // полка в печи
  const shelfTex = makeShelfTexture();
  const shelfMat = new THREE.MeshStandardMaterial({ map: shelfTex, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.25 });
  const shelf = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.97, 0.06, 72, 1, false), shelfMat);
  shelf.position.y = -0.03; shelf.receiveShadow = true;

  const spin = new THREE.Group();
  spin.add(vase, wheelG, shelf);
  scene.add(spin);
  if (mode === 'kiln') { wheelG.visible = false; shelf.visible = true; refl.visible = false; }
  else { wheelG.visible = true; shelf.visible = false; refl.visible = true; }

  // ---------- состояние формы ----------
  const rr = new Float32Array(ROWS), yy = new Float32Array(ROWS), inn = new Float32Array(ROWS);
  let uH = startShape.h;
  const targetD = Float32Array.from(startShape.r), dispA = Float32Array.from(startShape.r),
    velA = new Float32Array(RINGS), dispR = new Float32Array(RINGS), tmpR = new Float32Array(RINGS);
  let hBase = startShape.h, targetH = startShape.h, curH = startShape.h, velH = 0;
  let wheelR = 0.38;
  let touched = false, breathAmp = 1;
  let tween = null; // {t0, ms, fromD, toD, fromH, toH}

  const aOf = (t) => 1 + 0.016 * Math.sin(2 * t + 0.7) + 0.009 * Math.sin(3 * t + 2.1) + 0.005 * Math.sin(5 * t + 0.3);
  const aOfD = (t) => 0.032 * Math.cos(2 * t + 0.7) + 0.027 * Math.cos(3 * t + 2.1) + 0.025 * Math.cos(5 * t + 0.3);

  function rebuild() {
    buildPath(dispR, curH, rr, yy, inn);
    const pos = posAttr.array, nrm = nrmAttr.array, inn2 = aInner;
    for (let i = 0; i < ROWS; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(ROWS - 1, i + 1);
      let tr = rr[i1] - rr[i0], ty = yy[i1] - yy[i0];
      const L = Math.hypot(tr, ty) || 1; tr /= L; ty /= L;
      let nr = ty, ny = -tr;
      if (i === 0) { nr = 0; ny = -1; } else if (i === ROWS - 1) { nr = 0; ny = 1; }
      for (let j = 0; j <= SEG; j++) {
        const th = (j % SEG) / SEG * TAU, a = aOf(th), da = aOfD(th);
        const cs = Math.cos(th), sn = Math.sin(th), r = rr[i] * a;
        const p = (i * (SEG + 1) + j) * 3;
        pos[p] = r * cs; pos[p + 1] = yy[i]; pos[p + 2] = r * sn;
        const kk = nr * (-da / a);
        let nx = nr * cs - kk * sn, nz = nr * sn + kk * cs, nyy = ny;
        const nl = Math.hypot(nx, nyy, nz) || 1;
        nrm[p] = nx / nl; nrm[p + 1] = nyy / nl; nrm[p + 2] = nz / nl;
        inn2[i * (SEG + 1) + j] = inn[i];
      }
    }
    posAttr.needsUpdate = true; nrmAttr.needsUpdate = true;
    geo.getAttribute('aInner').needsUpdate = true;
  }

  // ---------- кадрирование: предмет 70-78% высоты, не обрезан при любой пропорции ----------
  // Правый «основной» кадр: если canvas расширен влево под текст (--vase-ext), кадрирование и
  // положение вазы считаются по исходной доле, а лишняя полоса слева показывает круг целиком.
  const ELEV = 0.235;
  const fitDir = new THREE.Vector3(0, Math.sin(ELEV), Math.cos(ELEV));
  const _pv = new THREE.Vector3();
  let viewW = 1, viewH = 1, projExt = 0;
  function applyProj(w, hh, ext) {
    const w0 = Math.max(1, w * (1 - ext));
    if (ext > 0) {
      camera.aspect = w0 / Math.max(1, hh);
      camera.setViewOffset(w0, hh, -(w - w0), 0, w, hh);
    } else {
      camera.clearViewOffset();
      camera.aspect = w / Math.max(1, hh);
      camera.updateProjectionMatrix();
    }
  }
  function fitCamera(snap) {
    camera.clearViewOffset();
    camera.aspect = (viewW * (1 - projExt)) / Math.max(1, viewH);
    camera.updateProjectionMatrix();
    const h = Math.max(curH, targetH, 0.2);
    const rMax = (() => { let m = 0.04; for (let i = 0; i < RINGS; i++) m = Math.max(m, dispA[i], targetD[i]); return m * 1.045; })();
    const withWheel = !snap && mode !== 'kiln';
    const fitWheel = withWheel && camera.aspect >= 1.1;   // широкий canvas: край диска спрятан внутри
    const halfW = fitWheel ? Math.max(rMax, wheelR * 1.035) : rMax;
    const yBot = (withWheel || mode === 'kiln') && !snap ? (fitWheel ? -0.075 : (mode === 'kiln' ? -0.08 : -0.02)) : 0;
    const wantY = fitWheel ? 0.76 : 0.78, wantX = fitWheel ? 0.94 : 0.90;
    const target = new THREE.Vector3(0, h * 0.5, 0);
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12, rad = Math.max(0.02, sampleRings(dispA, u) * 1.06), y = u * h;
      pts.push(new THREE.Vector3(rad, y, 0), new THREE.Vector3(-rad, y, 0),
        new THREE.Vector3(0, y, rad), new THREE.Vector3(0, y, -rad));
    }
    pts.push(new THREE.Vector3(halfW, yBot, 0), new THREE.Vector3(-halfW, yBot, 0),
      new THREE.Vector3(0, yBot, halfW), new THREE.Vector3(0, yBot, -halfW));
    let dist = 4.2;
    for (let it = 0; it < 9; it++) {
      camera.position.copy(fitDir).multiplyScalar(dist).add(target);
      camera.lookAt(target); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      let maxX = 0, maxY = -9, minY = 9;
      for (const p of pts) {
        _pv.copy(p).project(camera);
        const ax = Math.abs(_pv.x);
        if (ax > maxX) maxX = ax; if (_pv.y > maxY) maxY = _pv.y; if (_pv.y < minY) minY = _pv.y;
      }
      const fy = Math.max(0.02, (maxY - minY) / 2), fx = Math.max(0.02, maxX);
      const cy = (maxY + minY) / 2;
      const s = Math.max(fy / wantY, fx / wantX);
      dist *= s;
      target.y += cy * ((h - yBot) / (2 * fy));
      if (Math.abs(s - 1) < 0.003 && Math.abs(cy) < 0.003) break;
    }
    camera.position.copy(fitDir).multiplyScalar(dist).add(target);
    camera.lookAt(target); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    applyProj(viewW, viewH, projExt);
  }

  // ---------- материал: стадия печи, глазурь, наведение ----------
  let stage = 0, glazeKey = 'cobalt';
  const glazeCur = new THREE.Color(GLAZES.cobalt), glazeTgt = new THREE.Color(GLAZES.cobalt),
    glazeFrom = new THREE.Color(GLAZES.cobalt);
  let glazeT0 = -1;
  // линейные radiance под ACES-тонмаппинг: после тонмаппинга дают #4a0b06 → #b3240c → #ec5a14 → #ffa23a
  const cDeep = new THREE.Color().setRGB(0.080, 0.008, 0.003), cRed = new THREE.Color().setRGB(0.356, 0.027, 0.003),
    cOrange = new THREE.Color().setRGB(0.780, 0.068, 0.0005), cHot = new THREE.Color().setRGB(1.4134, 0.2130, 0.0094);
  const glowCol = new THREE.Color(0, 0, 0), glowLightCol = new THREE.Color('#ff6a1c');
  let hoverCur = 0, hoverTgt = 0, hoverY = 0.5;

  function updateMaterial() {
    const t = mode === 'kiln' ? stage : 0;
    const dry = smooth(0.0, 0.25, t), dimK = smooth(0.24, 0.29, t) * (1 - smooth(0.44, 0.56, t));
    const dim = 1 - 0.94 * dimK; // общий свет сцены гаснет до 6%
    key.intensity = KEY_I * dim; fill.intensity = FILL_I * dim; hemi.intensity = HEMI_I * dim;
    scene.environmentIntensity = dim;
    let gs = 0;
    if (t > 0.25 && t < 0.56) {
      gs = 1;
      if (t <= 0.29) glowCol.copy(cDeep).multiplyScalar(smooth(0.25, 0.29, t));
      else if (t <= 0.33) glowCol.copy(cDeep).lerp(cRed, (t - 0.29) / 0.04);
      else if (t <= 0.38) glowCol.copy(cRed).lerp(cOrange, (t - 0.33) / 0.05);
      else if (t <= 0.42) glowCol.copy(cOrange).lerp(cHot, (t - 0.38) / 0.04);
      else if (t <= 0.47) glowCol.copy(cHot).lerp(cRed, (t - 0.42) / 0.05);
      else if (t <= 0.52) glowCol.copy(cRed).lerp(cDeep, (t - 0.47) / 0.05);
      else glowCol.copy(cDeep).multiplyScalar(Math.max(0, 1 - (t - 0.52) / 0.04));
    } else { glowCol.setRGB(0, 0, 0); }
    U.uGlowColor.value.copy(glowCol);
    U.uGlowStrength.value = gs;
    U.uDryMix.value = dry;
    U.uCeramicMix.value = smooth(0.42, 0.57, t);
    U.uFrontier.value = t <= 0.55 ? 1.25 : lerp(1.25, -0.125, smooth(0.55, 0.80, t));
    U.uGlowDim.value = dimK;
    U.uHeight.value = Math.max(0.2, curH);
    U.uGlazeColor.value.copy(glazeCur);
    U.uHoverY.value = hoverY; U.uHoverAmt.value = hoverCur;
    glowLight.intensity = dimK * 3.4;
    glowLight.color.copy(glowLightCol);
    glowLight.position.set(0, curH * 0.16, 0);
    glowLight.distance = 1.16; glowLight.decay = 1.6;
  }

  let nowS = 0, needsSync = true;
  function syncGeom() {
    for (let i = 0; i < RINGS; i++) {
      const u = i / (RINGS - 1);
      const br = breathAmp * 0.035 * Math.sin(nowS * 1.7 - u * 0.9) * Math.sin(Math.PI * u);
      dispR[i] = clamp(dispA[i] * (1 + br), MIN_R, MAX_R);
    }
    rebuild();
    fitCamera(false);
    updateMaterial();
    needsSync = false;
  }

  // ---------- таймлайн: пружина формы, дыхание, вращение ----------
  let active = false, running = false, raf = 0, lastT = 0, angle = 0;
  let drag = null;
  let onChangeCb = null, onFirstTouchCb = null;

  function step(dt) {
    nowS += dt;
    const rps = mode === 'sculpt' ? (reduced ? 0 : 0.9) : 0.06;
    angle += rps * TAU * dt; spin.rotation.y = angle;
    if (tween) {
      const k = clamp((nowS - tween.t0) / Math.max(1e-3, tween.ms / 1000), 0, 1), e = k * k * (3 - 2 * k);
      for (let i = 0; i < RINGS; i++) targetD[i] = lerp(tween.fromD[i], tween.toD[i], e);
      targetH = lerp(tween.fromH, tween.toH, e);
      if (k >= 1) { tween = null; if (onChangeCb) onChangeCb(); }
    }
    const w = 40, kk = w * w, c = 2 * 0.8 * w;
    let moved = Math.abs(targetH - curH) > 1e-4 || Math.abs(velH) > 1e-4;
    // подшаги: явный Эйлер устойчив при шаге заметно меньше 2/w; при медленных кадрах (headless) dt до 50 мс
    const nsub = Math.max(1, Math.min(80, Math.ceil(dt / 0.005))), hdt = dt / nsub;
    for (let s = 0; s < nsub; s++) {
      for (let i = 0; i < RINGS; i++) {
        velA[i] += (kk * (targetD[i] - dispA[i]) - c * velA[i]) * hdt;
        dispA[i] += velA[i] * hdt;
        if (dispA[i] < MIN_R) { dispA[i] = MIN_R; if (velA[i] < 0) velA[i] = 0; }
        else if (dispA[i] > MAX_R) { dispA[i] = MAX_R; if (velA[i] > 0) velA[i] = 0; }
      }
      velH += (kk * (targetH - curH) - c * velH) * hdt; curH += velH * hdt;
      if (curH < 0.3) { curH = 0.3; if (velH < 0) velH = 0; }
      if (curH > 2.8) { curH = 2.8; if (velH > 0) velH = 0; }
    }
    for (let i = 0; i < RINGS; i++) {
      if (Math.abs(velA[i]) > 1e-4 || Math.abs(targetD[i] - dispA[i]) > 1e-4) moved = true;
    }
    if (!touched && mode === 'sculpt') { breathAmp = 1; moved = true; }
    else if (breathAmp > 0) { breathAmp = Math.max(0, breathAmp - dt / 0.16); moved = true; }
    if (Math.abs(hoverTgt - hoverCur) > 0.002) { hoverCur += (hoverTgt - hoverCur) * Math.min(1, dt * 16); moved = true; }
    if (glazeT0 >= 0) {
      const k = clamp((nowS - glazeT0) / 0.3, 0, 1), e = k * k * (3 - 2 * k);
      glazeCur.copy(glazeFrom).lerp(glazeTgt, e);
      if (k >= 1) glazeT0 = -1;
      moved = true;
    }
    if (rps !== 0) moved = true;
    const need = moved || needsSync;
    if (need) syncGeom();
    return need;
  }

  function render() {
    if (needsSync) syncGeom();
    renderer.render(scene, camera);
  }
  function tick(now) {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    let dt = (now - lastT) / 1000; lastT = now;
    if (!(dt > 0)) dt = 0.016; dt = Math.min(dt, 0.05);
    if (step(dt)) renderer.render(scene, camera);
  }

  function resize() {
    let w = canvas.clientWidth, hh = canvas.clientHeight;
    if (!w || !hh) { w = canvas.width || 300; hh = canvas.height || 300; }
    renderer.setSize(w, hh, false);
    viewW = w; viewH = hh;
    let ext = 0;
    try {
      const v = parseFloat(getComputedStyle(canvas).getPropertyValue('--vase-ext'));
      if (isFinite(v) && v > 0 && v < 0.45) ext = v;
    } catch (e) { /* */ }
    projExt = ext;
    fitCamera(false);
    updateMaterial();
    if (!active) render();
  }

  function snapshot(sw, sh) {
    const prevW = canvas.clientWidth || canvas.width, prevH = canvas.clientHeight || canvas.height;
    const prevPR = renderer.getPixelRatio();
    const prevVW = viewW, prevVH = viewH, prevExt = projExt;
    const wheelVis = wheelG.visible, shelfVis = shelf.visible, reflVis = refl.visible, hovSave = hoverCur;
    let url = '';
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(sw, sh, false);
      viewW = sw; viewH = sh; projExt = 0;
      wheelG.visible = false; shelf.visible = false; refl.visible = false; hoverCur = 0;
      const uSave = { h: U.uHeight.value };
      hoverTgt = 0;
      // кадр «в глазури»: зрелая керамика + глазурь, без свечения
      const tPrev = stage; stage = 1;
      // обновляем dispA/curH мгновенно, чтобы снимок был стабильным
      updateMaterial();
      U.uHeight.value = Math.max(0.2, curH);
      for (let i = 0; i < RINGS; i++) dispR[i] = clamp(dispA[i], MIN_R, MAX_R);
      rebuild();
      fitCamera(true);
      renderer.render(scene, camera);
      url = canvas.toDataURL('image/png');
      stage = tPrev;
      wheelG.visible = wheelVis; shelf.visible = shelfVis; refl.visible = reflVis; hoverCur = hovSave;
      renderer.setPixelRatio(prevPR);
      renderer.setSize(prevW, prevH, false);
      viewW = prevVW; viewH = prevVH; projExt = prevExt;
      updateMaterial();
      needsSync = true;
      fitCamera(false);
      if (active) { /* цикл перерисует */ } else render();
    } catch (e) { url = ''; }
    return url;
  }

  // ---------- указатель: лепка, высота, наведение ----------
  const rectC = () => canvas.getBoundingClientRect();
  function metrics() {
    const r = rectC(), w = r.width || 1, hh = r.height || 1;
    const q0 = new THREE.Vector3(0, 0, 0).project(camera);
    const q1 = new THREE.Vector3(0, curH, 0).project(camera);
    const qm = new THREE.Vector3(0, curH * 0.5, 0).project(camera);
    const qx = new THREE.Vector3(1, curH * 0.5, 0).project(camera);
    const sx = (q) => r.left + (q.x * 0.5 + 0.5) * w, sy = (q) => r.top + (-q.y * 0.5 + 0.5) * hh;
    return { r, x0: sx(qm), y0: sy(q0), y1: sy(q1), wppX: Math.abs(sx(qx) - sx(qm)) || 1 };
  }
  function localHit(cx, cy) {
    const r = rectC();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
    const m = metrics();
    const vRaw = (m.y0 - cy) / ((m.y0 - m.y1) || 1);
    if (vRaw < -0.03 || vRaw > 1.04) return null;
    const dxw = Math.abs((cx - m.x0) / m.wppX);
    const rad = Math.max(0.05, sampleRings(dispA, clamp(vRaw, 0, 1))) * 1.06 + 0.025;
    return dxw <= rad ? { v: clamp(vRaw, 0, 1), vRaw, m } : null;
  }
  function smoothProfile(arr, passes) {
    const tmp = new Float32Array(RINGS);
    for (let p = 0; p < passes; p++) {
      tmp.set(arr);
      for (let i = 1; i < RINGS - 1; i++) arr[i] = 0.25 * tmp[i - 1] + 0.5 * tmp[i] + 0.25 * tmp[i + 1];
    }
  }
  function clampSlope(arr, lim) {
    for (let p = 0; p < 2; p++) {
      for (let i = 0; i < RINGS - 1; i++) {
        const d = arr[i + 1] - arr[i];
        if (Math.abs(d) > lim) { const ex = (Math.abs(d) - lim) * Math.sign(d) * 0.5; arr[i] += ex; arr[i + 1] -= ex; }
      }
      for (let i = 0; i < RINGS; i++) arr[i] = clamp(arr[i], MIN_R, MAX_R);
    }
  }
  function firstTouch() {
    if (touched) return;
    touched = true;
    if (onFirstTouchCb) { try { onFirstTouchCb(); } catch (e) { /* */ } }
  }
  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const hit = localHit(e.clientX, e.clientY);
    if (!hit) return;
    drag = { id: e.pointerId, downY: e.clientY, hStart: targetH, heightMode: hit.vRaw > 0.9 };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    if (e.pointerType !== 'touch') { canvas.style.cursor = 'grabbing'; hoverTgt = 1; hoverY = hit.v; }
    firstTouch();
  }
  function onMove(e) {
    const isTouch = e.pointerType === 'touch';
    if (drag && e.pointerId === drag.id) {
      const m = metrics();
      const v = clamp((m.y0 - e.clientY) / ((m.y0 - m.y1) || 1), 0, 1);
      const dxw = Math.abs((e.clientX - m.x0) / m.wppX);
      const rT = clamp(dxw, MIN_R, MAX_R);
      const delta = rT - sampleRings(targetD, v);
      const sig = 0.09;
      for (let k = 0; k < RINGS; k++) {
        const u = k / (RINGS - 1), wk = Math.exp(-0.5 * ((u - v) / sig) ** 2);
        const far = Math.exp(-0.5 * ((u - v) / 0.24) ** 2) * (1 - wk);
        targetD[k] = clamp(targetD[k] + delta * wk - delta * 0.16 * far, MIN_R, MAX_R);
      }
      smoothProfile(targetD, 2);
      clampSlope(targetD, 0.06 * MAX_R);
      if (drag.heightMode) {
        const span = Math.abs(m.y0 - m.y1) || 1;
        targetH = clamp(drag.hStart + (drag.downY - e.clientY) * (curH / span), 0.65 * hBase, 1.35 * hBase);
      }
      hoverY = v; if (!isTouch) hoverTgt = 1;
      if (onChangeCb) { try { onChangeCb(); } catch (err) { /* */ } }
      needsSync = true;
      if (!active) render();
      return;
    }
    if (isTouch) return;
    const hit = localHit(e.clientX, e.clientY);
    if (hit) { hoverTgt = 1; hoverY = hit.v; canvas.style.cursor = 'grab'; }
    else { hoverTgt = 0; if (!drag) canvas.style.cursor = 'default'; }
    if (!active && hit) render();
  }
  function endDrag(e) {
    if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    drag = null;
    try { if (e && e.pointerId !== undefined) canvas.releasePointerCapture(e.pointerId); } catch (err) { /* */ }
    canvas.style.cursor = hoverTgt > 0.5 ? 'grab' : 'default';
    if (onChangeCb) { try { onChangeCb(); } catch (err) { /* */ } }
  }
  function onLeave() {
    if (drag) return;
    hoverTgt = 0; canvas.style.cursor = 'default';
    if (!active) render();
  }
  const onUp = (e) => endDrag(e);
  const onCancel = (e) => { endDrag(e); hoverTgt = 0; if (!active) render(); };

  canvas.style.touchAction = 'pan-y';
  canvas.style.cursor = 'default';
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('pointerleave', onLeave);

  // ---------- API ----------
  function resolveShape(shape) {
    if (typeof shape === 'string' && PRESETS[shape]) return { h: PRESETS[shape].h, r: Float32Array.from(PRESETS[shape].r) };
    if (shape && shape.r && shape.r.length === RINGS) {
      return { h: clamp(+shape.h || 1, 0.3, 2.8), r: Float32Array.from(shape.r, (v) => clamp(+v || 0, MIN_R, MAX_R)) };
    }
    return null;
  }
  function applyWheel() {
    wheelR = WHEEL_R;                 // размер диска одинаков при смене пресета
    wheelG.scale.set(wheelR, 1, wheelR);
    shelf.scale.set(SHELF_R, 1, SHELF_R);
  }
  function maxOf(arr) { let m = 0; for (let i = 0; i < RINGS; i++) m = Math.max(m, arr[i]); return m; }

  function setShape(shape, ms = 0) {
    const s = resolveShape(shape); if (!s) return;
    hBase = s.h;
    applyWheel();
    if (!active) ms = 0;
    if (!(ms > 0)) {
      tween = null;
      targetD.set(s.r); dispA.set(s.r); velA.fill(0);
      targetH = curH = s.h; velH = 0;
      syncGeom();
      if (onChangeCb) { try { onChangeCb(); } catch (e) { /* */ } }
      if (!active) render();
      return;
    }
    tween = { t0: nowS, ms, fromD: Float32Array.from(targetD), toD: s.r, fromH: targetH, toH: s.h };
  }
  function getShape() { return { h: targetH, r: Float32Array.from(targetD) }; }
  function setStage(t) {
    stage = clamp(+t || 0, 0, 1); updateMaterial();
    if (!active) render();
  }
  function setGlaze(key) {
    if (!GLAZES[key]) return;
    glazeFrom.copy(glazeCur); glazeTgt.set(GLAZES[key]);
    if (!active) { glazeCur.copy(glazeTgt); glazeT0 = -1; updateMaterial(); render(); return; }
    glazeT0 = nowS;
  }
  function setActive(b) {
    active = !!b;
    if (active) {
      if (!running) { running = true; lastT = performance.now(); raf = requestAnimationFrame(tick); }
    } else { running = false; cancelAnimationFrame(raf); }
  }
  function destroy() {
    setActive(false);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onCancel);
    canvas.removeEventListener('pointerleave', onLeave);
    try {
      geo.dispose(); clayMat.dispose(); wheelTex.dispose(); shelfTex.dispose();
      clayTex.dispose(); glazeTex.dispose();
      wheel.geometry.dispose(); wheelTop.dispose(); wheelDark.dispose();
      rim.geometry.dispose(); rim.material.dispose();
      refl.geometry.dispose(); refl.material.map.dispose(); refl.material.dispose();
      shelf.geometry.dispose(); shelfMat.dispose();
      if (scene.environment) scene.environment.dispose();
      renderer.dispose();
    } catch (e) { /* */ }
  }

  // ---------- старт ----------
  applyWheel();
  curH = targetH = hBase = startShape.h;
  resize();
  syncGeom();
  if (mode === 'kiln') { stage = 0; updateMaterial(); }
  if (opts.active) setActive(true);

  return {
    ok: true, getShape, setShape, setStage, setGlaze, setActive, render, snapshot,
    onChange(cb) { onChangeCb = typeof cb === 'function' ? cb : null; },
    onFirstTouch(cb) { onFirstTouchCb = typeof cb === 'function' ? cb : null; },
    resize, destroy,
    _metrics: () => { const m = metrics(); return { x0: m.x0, y0: m.y0, y1: m.y1, wppX: m.wppX }; },
    _rows: () => ({ rr: Array.from(rr).map((x) => +x.toFixed(3)), yy: Array.from(yy).map((x) => +x.toFixed(3)) }),
  };
}
