// Цепочка из шариков (InstancedMesh) и студийный фон: свечение за жетоном,
// тёмный градиент-задник, мягкая тень.
import * as THREE from 'three';
import { radialTexture, glowTexture } from './materials3d.js';

export function buildBackdrop(scene) {
  // Тёмный графит: радиальный градиент, углы уходят в чёрный.
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 420),
    new THREE.MeshBasicMaterial({ map: radialTexture([
      [0, '#272b31'], [0.55, '#16181d'], [1, '#0a0b0e'],
    ]) }),
  );
  backdrop.position.z = -140;
  scene.add(backdrop);

  // Панель контрового света за жетоном: чуть больше жетона (28×50 → 40×62),
  // мягкий спад яркости к краям. Прорези читаются светом, панель не заливает кадр.
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 68),
    new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false }),
  );
  glow.material.color.setScalar(1.6);
  glow.position.set(0, -1, -28);
  scene.add(glow);

  // Контактная тень под жетоном: мягкий тёмный эллипс на «полу» задника.
  const sc = document.createElement('canvas');
  sc.width = 256; sc.height = 96;
  const sx = sc.getContext('2d');
  const g = sx.createRadialGradient(128, 48, 8, 128, 48, 96);
  g.addColorStop(0, 'rgba(0,0,0,0.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  sx.scale(1, 0.5);
  sx.fillStyle = g;
  sx.fillRect(0, -48, 256, 192);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 45),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, opacity: 0.55 }),
  );
  shadow.position.set(0, -42, -139);
  scene.add(shadow);
}

// Ванта: спускается сверху, проходит через отверстие, уходит вверх.
export function buildChain(hole, material) {
  const { x, y } = hole;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x - 13, y + 46, 0.5),
    new THREE.Vector3(x - 4.5, y + 8, 0.5),
    new THREE.Vector3(x, y, 0.5),
    new THREE.Vector3(x + 4.5, y + 8, 0.5),
    new THREE.Vector3(x + 13, y + 46, 0.5),
  ]);
  const spacing = 2.1, r = 0.72;
  const len = curve.getLength();
  const count = Math.max(8, Math.round(len / spacing));
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 12, 10), material, count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const p = curve.getPoint((i + 0.5) / count);
    m.setPosition(p.x, p.y, p.z);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}
