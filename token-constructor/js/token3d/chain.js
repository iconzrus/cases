// Цепочка из шариков (InstancedMesh) и светлая студийная сцена:
// бесшовный светлый фон-градиент, глянцевый светлый пол, контактная тень.
import * as THREE from 'three';
import { gradientTexture } from './materials3d.js';

export function buildBackdrop(scene) {
  // Светло-серый бесшовный фон: вертикальный градиент #f2f4f6 → #c9ced4.
  // toneMapped = false, чтобы цвет прорези совпадал с фоном попиксельно.
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 420),
    new THREE.MeshBasicMaterial({
      map: gradientTexture([[0, '#f6f7f9'], [1, '#e4e8ec']], 8, 512),
      toneMapped: false,
    }),
  );
  backdrop.position.set(0, 210, -140); // нижний край вплотную к полу (y = 0)
  scene.add(backdrop);

  // Глянцевый светлый пол в цвет нижней части фона; полупрозрачный — под ним
  // видно зеркального «перевёрнутого» двойника жетона (слабое отражение).
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 320),
    new THREE.MeshPhysicalMaterial({
      color: 0xdfe3e8, metalness: 0, roughness: 0.16, envMapIntensity: 0.55,
      transparent: true, opacity: 0.82, depthWrite: false,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 20); // от фона (z = -140) вперёд до z = 180
  floor.renderOrder = 1; // пол рисуется после отражения, но до контактной тени
  scene.add(floor);

  // Контактная тень: мягкий тёмный эллипс сразу под жетоном (запечённая).
  const sc = document.createElement('canvas');
  sc.width = 256; sc.height = 128;
  const sx = sc.getContext('2d');
  const g = sx.createRadialGradient(128, 64, 6, 128, 64, 110);
  g.addColorStop(0, 'rgba(30,34,40,0.55)');
  g.addColorStop(0.5, 'rgba(30,34,40,0.22)');
  g.addColorStop(1, 'rgba(30,34,40,0)');
  sx.scale(1, 0.5);
  sx.fillStyle = g;
  sx.fillRect(0, -64, 256, 256);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(96, 40),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.15, 1);
  shadow.renderOrder = 2; // тень поверх пола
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
