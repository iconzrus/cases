// Сцена 3D-конструктора: светлая студия (светлый фон + глянцевый пол),
// жетон стоит на полу, поворотный стол ≈12 с/оборот, пинхол-проба пикселей
// (для тестов) и API window.__token3d.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeMaterials, setupRenderer, brushedTexture } from './materials3d.js';
import { buildBackdrop, buildChain } from './chain.js';
import { initProbe, probe } from './probe.js';

const still = new URLSearchParams(location.search).has('still');
const api = { canvas: null, probe: null, getProbes: null, setAzimuth: null };
export { api };

const DIST = 124; // жетон 50 мм ≈ 75% высоты кадра (fov 30°)
const SPIN_SPEED = (Math.PI * 2) / 12; // поворотный стол: оборот за ≈12 с
const VIEWS = { // смещения камеры от цели (центра жетона над полом)
  front: [0, 0, DIST], side: [DIST, 0, 0], top: [0, DIST, 0],
  bottom: [0, -DIST, 0], back: [0, 0, -DIST],
};

let renderer, scene, camera, controls, group, mats, tokenParts = null;
let targetY = 25; // высота центра жетона над полом
let spin = !still; // стол включён сразу (live-режим); в still — детерминизм для тестов
let tween = null;
const clock = new THREE.Clock();
let probes = { hole: { x: 0, y: -2.7 }, metal: { x: 0, y: -22.5 }, backdrop: { x: 24, y: -2.7 } };

export async function initStage() {
  const canvas = document.getElementById('token3dCanvas');
  const wrap = document.getElementById('stage3dWrap');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe3e8);
  camera = new THREE.PerspectiveCamera(30, 1, 1, 800);
  camera.position.set(0, targetY, DIST);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = 45;
  controls.maxDistance = 300;
  controls.target.set(0, targetY, 0);
  // Светлая студия: большой мягкий ключ сверху-спереди-слева, заполнение справа,
  // контровой рим сзади; контактная тень запечена, карты теней не нужны.
  const key = new THREE.DirectionalLight(0xffffff, 1.15);
  key.position.set(-70, 110, 60);
  const fill = new THREE.DirectionalLight(0xffffff, 0.4);
  fill.position.set(90, 30, 50);
  const rim = new THREE.DirectionalLight(0xeef2f6, 0.55);
  rim.position.set(20, 50, -100);
  scene.add(key, fill, rim, new THREE.AmbientLight(0xffffff, 0.3));
  setupRenderer(renderer, scene);
  buildBackdrop(scene);
  mats = makeMaterials(brushedTexture());
  group = new THREE.Group();
  scene.add(group);
  if (!still) controls.addEventListener('start', () => setSpin(false)); // перетаскивание останавливает стол
  sizeTo(wrap);
  new ResizeObserver(() => sizeTo(wrap)).observe(wrap);
  window.__token3d = api;
  api.canvas = canvas;
  api.probe = probe;
  api.getProbes = () => ({
    hole: probe(probes.hole.x, probes.hole.y + targetY),
    metal: probe(probes.metal.x, probes.metal.y + targetY),
    backdrop: probe(probes.backdrop.x, probes.backdrop.y + targetY),
  });
  api.setAzimuth = (deg) => {
    const a = deg * Math.PI / 180;
    camera.position.set(Math.sin(a) * DIST, targetY, Math.cos(a) * DIST);
    camera.lookAt(0, targetY, 0);
  };
  api._dbg = () => ({ cam: camera.position.toArray(), rot: group.rotation.toArray(), still, spin });
  renderer.render(scene, camera);
  initProbe(renderer, camera);
  const loader = document.getElementById('load3d');
  if (loader) loader.classList.add('hidden');
  requestAnimationFrame(frame);
}

function sizeTo(wrap) {
  const w = wrap.clientWidth, h = wrap.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

export function setToken(res, metalKey, chainOn) {
  if (tokenParts) {
    group.remove(tokenParts.mesh, tokenParts.refl);
    if (tokenParts.chain) group.remove(tokenParts.chain);
    if (tokenParts.bridges) group.remove(tokenParts.bridges);
    tokenParts.mesh.geometry.dispose();
    tokenParts.refl.material.dispose();
    if (tokenParts.chain) tokenParts.chain.dispose();
  }
  targetY = res.blank.h / 2 + 0.2; // нижней кромкой стоит на полу
  group.position.y = targetY;
  controls.target.set(0, targetY, 0);
  const base = mats[metalKey] || mats.steel;
  const mesh = new THREE.Mesh(res.geo, base);
  group.add(mesh);
  // Трафаретные перемычки: тонкие металлические полосы 0,6 мм через «островки»
  // букв — держат островки прикреплёнными и в 3D, как в файле резки.
  let bridgeGroup = null;
  if (res.bridges && res.bridges.length) {
    bridgeGroup = new THREE.Group();
    for (const b of res.bridges) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.6, 1.04), base);
      m.position.set(b.x, b.y, 0);
      bridgeGroup.add(m);
    }
    group.add(bridgeGroup);
  }
  // Зеркальный двойник под полом: перевёрнутая бледная копия — сквозь слегка
  // прозрачный пол читается как слабое отражение (дешевле Reflector).
  const reflMat = base.clone();
  reflMat.transparent = true;
  reflMat.opacity = 0.18;
  reflMat.side = THREE.DoubleSide;
  reflMat.depthWrite = false;
  const refl = new THREE.Mesh(res.geo, reflMat);
  refl.scale.y = -1;
  refl.position.y = -2 * targetY;
  group.add(refl);
  let chain = null;
  if (chainOn) {
    chain = buildChain(res.chain, mats.chain);
    group.add(chain);
  }
  tokenParts = { mesh, refl, chain, bridges: bridgeGroup };
  probes.hole = res.blank.probeHole;
  probes.metal = res.blank.probeMetal;
  probes.backdrop = { x: 24, y: res.blank.probeHole.y };
}

export function setView(name) {
  const off = VIEWS[name];
  if (!off) return;
  const to = new THREE.Vector3(off[0], targetY + off[1], off[2]);
  if (still) { camera.position.copy(to); camera.lookAt(0, targetY, 0); }
  else { spin = false; tweenView(to, 700); }
}

export function setSpin(on) {
  spin = on;
  const b = document.getElementById('spin3d');
  if (b) b.classList.toggle('selected', on);
}
export function getSpin() { return spin; }
export function getStill() { return still; }

function tweenView(to, ms) {
  tween = { from: camera.position.clone(), to, t0: performance.now(), ms };
}

function frame() {
  requestAnimationFrame(frame);
  const dt = clock.getDelta();
  if (tween) {
    const k = Math.min(1, (performance.now() - tween.t0) / tween.ms);
    const e = 1 - Math.pow(1 - k, 3);
    camera.position.lerpVectors(tween.from, tween.to, e);
    camera.lookAt(controls.target);
    if (k >= 1) tween = null;
  }
  if (!still && spin && !tween) group.rotation.y += SPIN_SPEED * dt; // стол ≈ 12 с/оборот
  controls.update();
  renderer.render(scene, camera);
}
