// Сцена 3D-конструктора: рендерер, камера, OrbitControls, виды, idle-качание,
// пинхол-проба пикселей (для тестов) и API window.__token3d.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeMaterials, setupRenderer, brushedTexture } from './materials3d.js';
import { buildBackdrop, buildChain } from './chain.js';
import { initProbe, probe } from './probe.js';

const still = new URLSearchParams(location.search).has('still');
const api = { canvas: null, probe: null, getProbes: null, setAzimuth: null };
export { api };

const DIST = 124; // жетон 50 мм ≈ 75% высоты кадра (fov 30°)
const VIEWS = {
  front: [0, 0, DIST], side: [DIST, 0, 0], top: [0, DIST, 0],
  bottom: [0, -DIST, 0], back: [0, 0, -DIST],
};

let renderer, scene, camera, controls, group, mats, tokenParts = null;
let baseY = 0; // стартовый разворот жетона (живой режим: ~20°)
let tween = null, probes = { hole: { x: 0, y: -2.7 }, metal: { x: 0, y: -22.5 } };

export async function initStage() {
  const canvas = document.getElementById('token3dCanvas');
  const wrap = document.getElementById('stage3dWrap');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101216);
  camera = new THREE.PerspectiveCamera(30, 1, 1, 800);
  camera.position.set(...VIEWS.front);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = 45;
  controls.maxDistance = 300;
  controls.autoRotateSpeed = 2;
  // Студийный свет: ключ сверху-слева, слабый контровой рим, чуть амбиента.
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(-60, 80, 70);
  const rim = new THREE.DirectionalLight(0xdfe8f2, 0.35);
  rim.position.set(40, 30, -90);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.12));
  setupRenderer(renderer, scene);
  buildBackdrop(scene);
  mats = makeMaterials(brushedTexture());
  group = new THREE.Group();
  if (!still) {
    baseY = 20 * Math.PI / 180; // лёгкий стартовый ракурс
    group.rotation.y = baseY;
  }
  scene.add(group);
  sizeTo(wrap);
  new ResizeObserver(() => sizeTo(wrap)).observe(wrap);
  window.__token3d = api;
  api.canvas = canvas;
  api.probe = probe;
  api.getProbes = () => ({ hole: probe(probes.hole.x, probes.hole.y), metal: probe(probes.metal.x, probes.metal.y) });
  api.setAzimuth = (deg) => {
    const a = deg * Math.PI / 180;
    camera.position.set(Math.sin(a) * DIST, 0, Math.cos(a) * DIST);
    camera.lookAt(0, 0, 0);
  };
  api._dbg = () => ({ cam: camera.position.toArray(), rot: group.rotation.toArray(), still });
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

export function setToken(res, metalKey) {
  if (tokenParts) {
    group.remove(tokenParts.mesh, tokenParts.chain);
    tokenParts.mesh.geometry.dispose();
    tokenParts.chain.dispose();
  }
  const mesh = new THREE.Mesh(res.geo, mats[metalKey] || mats.steel);
  group.add(mesh);
  const chain = buildChain(res.chain, mats.chain);
  group.add(chain);
  tokenParts = { mesh, chain };
  probes.hole = res.blank.probeHole;
  probes.metal = res.blank.probeMetal;
}

export function setView(name) {
  const pos = VIEWS[name];
  if (!pos) return;
  if (still) { camera.position.set(...pos); camera.lookAt(0, 0, 0); }
  else { baseY = 0; tweenView(pos, 700); }
}

export function setSpin(on) { controls.autoRotate = on; }
export function getStill() { return still; }

function tweenView(to, ms) {
  tween = { from: camera.position.clone(), to: new THREE.Vector3(...to), t0: performance.now(), ms };
}

function frame(t) {
  requestAnimationFrame(frame);
  if (tween) {
    const k = Math.min(1, (performance.now() - tween.t0) / tween.ms);
    const e = 1 - Math.pow(1 - k, 3);
    camera.position.lerpVectors(tween.from, tween.to, e);
    camera.lookAt(0, 0, 0);
    if (k >= 1) tween = null;
  }
  if (!still && !tween && !controls.autoRotate) {
    group.rotation.y = baseY + 0.045 * Math.sin(t * 0.0009);
    group.rotation.x = 0.018 * Math.sin(t * 0.0007);
  }
  controls.update();
  renderer.render(scene, camera);
}
