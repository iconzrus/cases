// ============================================================================
// stage.js — общий движок первого экрана («Тёплый контур»). WebGL2, без библиотек, ES-модуль.
//
//   import { createStage } from './stage.js';
//   const stage = createStage({
//     canvas,                                  // <canvas> на весь кадр
//     textures: { lit: 'lit', dark: 'dark', weights: 'weights', heat: 'heat', depth: 'depth' },
//     uniforms: { uA: [0, 0, 1, 0] },          // свои uniform-значения (объявления — во fragment)
//     fragment: `
//       uniform vec4 uA;
//       void main() {
//         vec2 s = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes; // экран 0..1, y вниз
//         vec2 uv = coverUv(s);                                          // uv картинки
//         vec3 dark = texture(dark, uv).rgb;
//         vec3 lit  = texture(lit, uv).rgb;
//         outColor = vec4(dark + uA.x * (lit - dark), 1.0);
//       }`,
//     onFrame: ({ dt, time }) => true,         // см. ниже; dt в секундах, не больше 0.05
//     onResize: ({ width, height }) => {},     // необязательно
//     base: 'assets/img',                      // необязательно, папка текстур
//   });
//
// ФАЙЛЫ. Ширина окна < 760 -> к базовому имени добавляется '-m'. Цветные (lit, dark) — .webp,
// с мипмапами (LINEAR_MIPMAP_LINEAR); данные (weights, heat, depth) — .png, LINEAR без мипмапов.
// Своя пара: textures: { name: { file: 'foo', kind: 'color'|'data', ext: 'webp' } }.
// Текстура: uv (0,0) = левый верхний угол картинки (UNPACK_FLIP_Y_WEBGL = false,
// UNPACK_COLORSPACE_CONVERSION_WEBGL = NONE).
//
// В ШЕЙДЕРЕ ГОТОВЫ (объявлены движком):
//   uniform vec2  uRes;     размер буфера отрисовки в пикселях (canvas.width, canvas.height)
//   uniform vec4  uCover;   uv картинки = (экранные 0..1, y вниз) * uCover.xy + uCover.zw;
//                           cover с точкой фокуса: десктоп 100% 60%, телефон 50% 50%. Помощник: coverUv(s)
//   uniform float uTime;    секунды, растут только на нарисованных кадрах
//   uniform vec2  uPointer; указатель в uv картинки; (-1,-1), пока его нет (stage.setPointer)
//   uniform sampler2D <имя>; по одной на каждый ключ textures
//   out vec4 outColor;      результат пишется сюда
//
// onFrame({ dt, time }) вызывается перед кадром, пока идёт цикл. Вернуть:
//   true    — нарисовать кадр и звать снова на следующем rAF (полная частота);
//   число N — нарисовать кадр и держать цикл, но не чаще одного кадра в N мс (например 1000/30);
//   false   — покой: кадр рисуется, только если был invalidate(), после чего цикл останавливается.
// Цикл стоит, пока вкладка скрыта или canvas вне экрана.
//
// stage.invalidate()        — «нужен кадр» (событие мыши, смена состояния);
// stage.setPointer(u, v)    — указатель в uv картинки (сам зовёт invalidate);
// stage.setUniform(name, v) — обновить свой uniform (число или массив 2/3/4);
// stage.screenToUv(x, y)    — CSS-пиксели относительно canvas -> { u, v } картинки;
// stage.uvToScreen(u, v)    — { u, v } картинки -> CSS-пиксели относительно canvas;
// stage.frames              — сколько кадров нарисовано; stage.ready / stage.fallback / stage.isMobile;
// stage.width, stage.height — размер canvas в CSS-пикселях; stage.dpr — фактический DPR (<= 2, на телефоне <= 1.75).
// stage.destroy()           — остановить и отвязать.
//
// Ошибка WebGL2, потеря контекста или незагруженная картинка: canvas скрыт (opacity 0 / display none),
// под ним видна <img> poster.jpg; stage.fallback == true. Экрана загрузки нет: canvas проявляется
// поверх тёмного фона за 500 мс после первого нарисованного кадра.
// ============================================================================

const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG_HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uRes;
uniform vec4 uCover;
uniform float uTime;
uniform vec2 uPointer;
vec2 coverUv(vec2 s) { return s * uCover.xy + uCover.zw; }
`;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('текстура не загрузилась: ' + url));
    img.src = url;
  });
}

export function createStage(opts) {
  const canvas = opts.canvas;
  if (!canvas) throw new Error('createStage: нужен canvas');
  const base = (opts.base || 'assets/img').replace(/\/+$/, '');
  const isMobile = window.innerWidth < 760;
  const focus = opts.focus || (isMobile ? [0.5, 0.5] : [1.0, 0.6]);
  const maxDpr = opts.maxDpr || (isMobile ? 1.75 : 2);
  const fragment = opts.fragment || 'void main(){ outColor = vec4(0.0, 0.0, 0.0, 1.0); }';
  const onFrame = typeof opts.onFrame === 'function' ? opts.onFrame : null;
  const onResize = typeof opts.onResize === 'function' ? opts.onResize : null;
  const extra = Object.assign({}, opts.uniforms || {});

  const textures = Object.entries(opts.textures || {}).map(([key, val]) => {
    const o = typeof val === 'string' ? { file: val } : (val || {});
    const file = o.file || key;
    const kind = o.kind || (/^(lit|dark)/.test(file) || /^(lit|dark)/.test(key) ? 'color' : 'data');
    const ext = o.ext || (kind === 'color' ? 'webp' : 'png');
    const name = o.name || key;
    return { key, name, kind, url: `${base}/${file}${isMobile ? '-m' : ''}.${ext}` };
  });

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cover = new Float32Array([1, 1, 0, 0]);
  const pointer = new Float32Array([-1, -1]);

  const stage = {
    canvas, isMobile, frames: 0, ready: false, fallback: false,
    width: 0, height: 0, dpr: 1, imageWidth: 0, imageHeight: 0,
    get reducedMotion() { return reduced.matches; },
  };

  let gl = null, program = null, vao = null, loc = null, lost = false;
  let images = null, texList = [], imgW = 0, imgH = 0;
  let enabled = false, visible = true, destroyed = false;
  let rafId = 0, lastNow = 0, time = 0, dirty = false, wantsFrames = false;
  let pace = -1, lastDraw = -1e9, pendingDt = 0, revealPending = false;

  canvas.style.opacity = '0';

  function setUniformValue(l, v) {
    if (l == null || l === -1) return;
    if (typeof v === 'number') gl.uniform1f(l, v);
    else if (typeof v === 'boolean') gl.uniform1f(l, v ? 1 : 0);
    else if (v && (Array.isArray(v) || ArrayBuffer.isView(v))) {
      const n = v.length;
      if (n === 2) gl.uniform2fv(l, v);
      else if (n === 3) gl.uniform3fv(l, v);
      else if (n === 4) gl.uniform4fv(l, v);
      else if (n === 1) gl.uniform1f(l, v[0]);
      else gl.uniform1fv(l, v);
    }
  }

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('шейдер не собрался: ' + log);
    }
    return sh;
  }

  function setupResources() {
    const samplerDecl = textures.map((t) => {
      if (!/^[A-Za-z_]\w*$/.test(t.name)) throw new Error('плохое имя текстуры: ' + t.name);
      return `uniform sampler2D ${t.name};`;
    }).join('\n');
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_HEAD + samplerDecl + '\nout vec4 outColor;\n' + fragment);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error('шейдерная программа не слинковалась: ' + log);
    }
    program = prog;
    vao = gl.createVertexArray();
    loc = {
      uRes: gl.getUniformLocation(program, 'uRes'),
      uCover: gl.getUniformLocation(program, 'uCover'),
      uTime: gl.getUniformLocation(program, 'uTime'),
      uPointer: gl.getUniformLocation(program, 'uPointer'),
      samplers: {}, extras: {},
    };
    gl.useProgram(program);
    texList = textures.map((t, i) => {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, images[i]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (t.kind === 'color') {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } else {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const sl = gl.getUniformLocation(program, t.name);
      if (sl) gl.uniform1i(sl, i);
      return tex;
    });
    gl.bindVertexArray(vao);
    return true;
  }

  function updateCover() {
    const cw = stage.width, ch = stage.height;
    if (!imgW || !imgH || !cw || !ch) return;
    const s = Math.max(cw / imgW, ch / imgH);
    const wd = imgW * s, hd = imgH * s;
    cover[0] = cw / wd;
    cover[1] = ch / hd;
    cover[2] = (1 - cover[0]) * focus[0];
    cover[3] = (1 - cover[1]) * focus[1];
  }

  function resize() {
    const cw = Math.max(1, Math.round(canvas.clientWidth || stage.width || 1));
    const ch = Math.max(1, Math.round(canvas.clientHeight || stage.height || 1));
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    stage.width = cw; stage.height = ch; stage.dpr = dpr;
    const bw = Math.max(1, Math.round(cw * dpr));
    const bh = Math.max(1, Math.round(ch * dpr));
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    updateCover();
    if (onResize && imgW && imgH) {
      try { onResize({ width: cw, height: ch, dpr }); } catch (err) { console.error(err); }
    }
  }

  function draw() {
    if (!gl || !program || lost || gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    if (loc.uRes) gl.uniform2f(loc.uRes, canvas.width, canvas.height);
    if (loc.uCover) gl.uniform4fv(loc.uCover, cover);
    if (loc.uTime) gl.uniform1f(loc.uTime, time);
    if (loc.uPointer) gl.uniform2f(loc.uPointer, pointer[0], pointer[1]);
    for (let i = 0; i < texList.length; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texList[i]);
    }
    for (const k in extra) {
      let l = loc.extras[k];
      if (l === undefined) l = loc.extras[k] = gl.getUniformLocation(program, k);
      setUniformValue(l, extra[k]);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    stage.frames++;
    if (revealPending) {
      revealPending = false;
      canvas.style.transition = 'opacity 500ms ease';
      canvas.style.opacity = '1';
    }
  }

  function schedule() {
    wantsFrames = true;
    if (rafId || !enabled || destroyed || !visible || document.hidden) return;
    lastNow = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function pause() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    pendingDt = 0;
  }

  function tick(now) {
    rafId = 0;
    if (!enabled || destroyed) { wantsFrames = false; return; }
    let dt = (now - lastNow) / 1000;
    lastNow = now;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.05) dt = 0.05;
    if (pace > 0 && !dirty && (now - lastDraw) < pace) {
      pendingDt = Math.min(0.05, pendingDt + dt);
      if (visible && !document.hidden && !destroyed) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(tick);
      }
      return;
    }
    dt = Math.min(0.05, pendingDt + dt);
    pendingDt = 0;
    time += dt;
    let r = false;
    if (onFrame) {
      try { r = onFrame({ dt, time }); } catch (err) { console.error(err); r = false; }
    }
    if (r === true) pace = 0;
    else if (typeof r === 'number' && r > 0) pace = r;
    else pace = -1;
    const keep = r === true || pace > 0;
    if (keep || dirty) { draw(); lastDraw = now; }
    dirty = false;
    if (keep) {
      lastNow = performance.now();
      rafId = requestAnimationFrame(tick);
    } else {
      wantsFrames = false;
    }
  }

  function invalidate() {
    dirty = true;
    if (enabled && !destroyed) schedule();
  }

  function fail(err) {
    if (err) console.warn('[stage] запасная картинка:', err.message || err);
    enabled = false;
    stage.ready = false;
    stage.fallback = true;
    wantsFrames = false;
    pause();
    revealPending = false;
    canvas.style.transition = 'none';
    canvas.style.opacity = '0';
    canvas.style.display = 'none';
  }

  function onLost(e) {
    e.preventDefault();
    lost = true;
    enabled = false;
    stage.ready = false;
    stage.fallback = true;
    wantsFrames = false;
    pause();
    revealPending = false;
    canvas.style.transition = 'none';
    canvas.style.opacity = '0';
  }

  function onRestored() {
    if (destroyed || !gl || !images) return;
    lost = false;
    try {
      setupResources();
    } catch (err) {
      fail(err);
      return;
    }
    enabled = true;
    stage.fallback = false;
    stage.ready = true;
    updateCover();
    resize();
    dirty = true;
    revealPending = true;
    schedule();
  }

  function onVis() {
    if (document.hidden) pause();
    else if (wantsFrames) schedule();
  }
  document.addEventListener('visibilitychange', onVis);

  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      visible = !!(e && e.isIntersecting);
      if (visible) { if (wantsFrames) schedule(); } else pause();
    }, { threshold: 0 });
    io.observe(canvas);
  }

  function onWinResize() {
    if (!enabled) return;
    resize();
    dirty = true;
    schedule();
  }
  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => {
      if (!enabled) return;
      const cw = Math.round(canvas.clientWidth), ch = Math.round(canvas.clientHeight);
      if (!cw || !ch) return;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      if (cw === stage.width && ch === stage.height && dpr === stage.dpr) return;
      resize();
      dirty = true;
      schedule();
    });
    ro.observe(canvas);
  }
  window.addEventListener('resize', onWinResize);

  async function boot() {
    resize();
    let glc = null;
    try {
      glc = canvas.getContext('webgl2', {
        alpha: false, antialias: false, depth: false, stencil: false,
        premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance',
      });
    } catch (err) { glc = null; }
    if (!glc) { fail(new Error('WebGL2 недоступен')); return; }
    gl = glc;
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    try {
      const list = await Promise.all(textures.map((t) => loadImage(t.url)));
      if (destroyed) return;
      images = list;
      const ci = Math.max(0, textures.findIndex((t) => t.kind === 'color'));
      const ref = list[ci] || list[0];
      imgW = ref ? (ref.naturalWidth || ref.width || 0) : 0;
      imgH = ref ? (ref.naturalHeight || ref.height || 0) : 0;
      stage.imageWidth = imgW; stage.imageHeight = imgH;
      if (!imgW || !imgH) throw new Error('пустая текстура');
      setupResources();
      updateCover();
      resize();
      enabled = true;
      stage.ready = true;
      stage.fallback = false;
      dirty = true;
      revealPending = true;
      schedule();
    } catch (err) {
      fail(err);
    }
  }

  stage.invalidate = invalidate;
  stage.setPointer = (u, v) => { pointer[0] = u; pointer[1] = v; invalidate(); };
  stage.setUniform = (name, value) => { extra[name] = value; invalidate(); };
  stage.screenToUv = (x, y) => {
    const X = x / (stage.width || 1), Y = y / (stage.height || 1);
    return { u: X * cover[0] + cover[2], v: Y * cover[1] + cover[3] };
  };
  stage.uvToScreen = (u, v) => ({
    x: ((u - cover[2]) / (cover[0] || 1)) * stage.width,
    y: ((v - cover[3]) / (cover[1] || 1)) * stage.height,
  });
  stage.destroy = () => {
    destroyed = true;
    pause();
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('resize', onWinResize);
    if (io) io.disconnect();
    if (ro) ro.disconnect();
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    if (gl) {
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
  };

  boot();
  return stage;
}
