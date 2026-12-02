// Детекция лица (MediaPipe Tasks Vision) и вставка лица в слот шаблона.
const VISION_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

let detector = null;

export async function ensureDetector() {
  if (detector) return detector;
  const vision = await import(VISION_URL);
  const files = await vision.FilesetResolver.forVisionTasks(`${VISION_URL}/wasm`);
  detector = await vision.FaceDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
    runningMode: 'IMAGE',
  });
  return detector;
}

// Лицо: bbox x1.7 -> кроп под пропорцию слота -> яркость -> эллипс с растушёвкой 6px.
export function drawFace(ctx, img, box, slot, skin) {
  const expW = box.width * 1.7, expH = box.height * 1.7;
  const cx = box.originX + box.width / 2, cy = box.originY + box.height / 2;
  const target = slot.rx / slot.ry;
  let cw = Math.max(expW, expH * target);
  cw = Math.min(cw, img.width, img.height * target);
  const ch = cw / target;
  const sx = Math.max(0, Math.min(cx - cw / 2, img.width - cw));
  const sy = Math.max(0, Math.min(cy - ch / 2, img.height - ch));
  const fc = new OffscreenCanvas(slot.rx * 2, slot.ry * 2);
  const fx = fc.getContext('2d');
  fx.filter = `brightness(${harmonize(img, sx, sy, cw, ch, skin)})`;
  fx.drawImage(img, sx, sy, cw, ch, 0, 0, fc.width, fc.height);
  const feather = 6 / Math.max(fc.width, fc.height);
  fx.globalCompositeOperation = 'destination-in';
  fx.save();
  fx.translate(fc.width / 2, fc.height / 2);
  fx.scale(fc.width / 2, fc.height / 2);
  const g = fx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, '#fff');
  g.addColorStop(1 - feather * 2, '#fff');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  fx.fillStyle = g;
  fx.fillRect(-1, -1, 2, 2);
  fx.restore();
  ctx.drawImage(fc, slot.cx - slot.rx, slot.cy - slot.ry);
}

function harmonize(img, sx, sy, cw, ch, skin) {
  const t = new OffscreenCanvas(32, 32);
  t.getContext('2d').drawImage(img, sx, sy, cw, ch, 0, 0, 32, 32);
  const d = t.getContext('2d').getImageData(0, 0, 32, 32).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const avg = sum / (d.length / 4) / 255;
  return Math.max(0.85, Math.min(1.15, skin / Math.max(avg, 0.05)));
}
