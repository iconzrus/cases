(() => {
  'use strict';
  const doc = document, html = doc.documentElement;
  const EYE = { p: 0, ready: false, sA: null, sB: null, set(v) { setFrozen(v); } };
  window.__eye = EYE;

  if (!window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.WebGL2RenderingContext) return;
  const ROOT = doc.body.dataset.root || '';   // внутренние страницы: data-root="../"
  const canvas = doc.querySelector('canvas.gl');
  const flight = doc.querySelector('.flight');
  const stage = doc.querySelector('.stage');
  if (!canvas || !flight || !stage) return;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return;

  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
  const FRAG = `#version 300 es
precision highp float;
uniform highp sampler2D uPortrait, uDepthA, uBeach, uDepthB, uLens;
uniform vec2 uRes, uCam, uAnchor, uLC, uE2, uWH, uMouse;
uniform float uScale, uP, uCamS, uCamK, uCamE, uDp, uTime, uSel;
uniform float uPortraitF, uHasLens, uHasDepth, uHasBeach;
uniform vec3 uBg;
uniform vec4 uLensRect;
out vec4 o;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  float a = hash(i), b = hash(i + vec2(1.,0.)), c = hash(i + vec2(0.,1.)), d = hash(i + vec2(1.,1.));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { s += a*noise(p); p = p*2.03 + 17.1; a *= 0.5; }
  return s/0.875;
}
vec3 colorAt(vec2 X){
  vec2 q = uAnchor + (X - uCam)/uCamS;
  float s = uCamS, e = uCamE;
  if (uSel < 0.5) {
    float dT = length((q - uLC)/vec2(130., 140.));
    q -= uMouse * vec2(16., 10.) * (1. - smoothstep(.35, 1., dT)) * (1. - e);
  }
  vec2 uv = q/uWH;
  float depth = 0.35;
  if (uSel < 0.5) { if (uHasDepth > 0.5) depth = texture(uDepthA, clamp(uv, 0., 1.)).r; }
  else { if (uHasDepth > 0.5) depth = texture(uDepthB, clamp(uv, 0., 1.)).r; }
  vec2 puv = uMouse*(depth - 0.35)*vec2(.010, .006)*(1. - e);
  uv += puv;
  vec2 qs = q - puv*uWH;
  float msk = (1. - smoothstep(0., .12, qs.y/uWH.y)) * uPortraitF;
  vec3 col;
  if (uSel < 0.5) {
    col = texture(uPortrait, uv).rgb;
    if (uHasLens > 0.5) {
      float lw = smoothstep(1.3, 2.6, s) * (1. - smoothstep(.8, 1., length((qs - uLC)/vec2(330., 220.))));
      if (lw > 0.001) col = mix(col, texture(uLens, (qs - uLensRect.xy)/uLensRect.zw).rgb, lw);
    }
    col = mix(col, uBg, msk);
  } else {
    float rw = smoothstep(1080., 1130., qs.y);
    uv.x += .0012 * sin(qs.y*.09 + uTime*1.4 + sin(qs.y*.023 + uTime*.31)*1.6) * rw;
    col = texture(uBeach, uv).rgb;
    col = mix(col, uBg, msk);
    float band = smoothstep(820., 850., qs.y) * (1. - smoothstep(980., 1010., qs.y));
    if (band > 0.001) {
      float fn = fbm(vec2(uv.x*5.0 - uTime*.018, qs.y*.012));
      col += vec3(.55, .65, .72) * fn * .16 * band;
    }
    if (uHasBeach < 0.5) col = vec3(1., .95, .84);
  }
  return col;
}
void main(){
  vec2 X = vec2(gl_FragCoord.x, uRes.y*uScale - gl_FragCoord.y)/uScale;
  float f = clamp(abs(uDp)*.5, 0., .14);
  vec3 col;
  if (f < 0.0008) {
    col = colorAt(X);
  } else {
    float j = hash(gl_FragCoord.xy + vec2(fract(uTime)*61.0, 13.0));
    vec3 acc = vec3(0.);
    for (int i = 0; i < 12; i++) {
      float t = (float(i) + j)/12.0 * f;
      acc += colorAt(X + (uCam - X)*t);
    }
    col = acc/12.0;
  }
  vec2 q = uAnchor + (X - uCam)/uCamS;
  if (uSel < 0.5) {
    float dG = length(q - uAnchor);
    col += vec3(1., .42, .1) * exp(-(dG*dG)/3600.) * (.10 + .08*sin(uTime*1.6));
  }
  vec2 dv = X - uCam;
  vec2 dvS = dv + vec2(1e-5);
  float dP = length(dv);
  float hyp = length(uRes);
  float s = uCamS;
  float L = 0.;
  if (uSel < 0.5) {
    float t = clamp((uP - .30)/.20, 0., 1.);
    float g = 11.*pow(t, 2.2);
    float R = 45.*s * pow((1.1*hyp)/(45.*s), t);
    float dd = dP/R;
    float I = pow(1./(1. + dd*dd), 1.5);
    I *= 1. + .10*cos(atan(dvS.y, dvS.x)*9. + uP*6.0 + log(dd + .02)*3.) * smoothstep(.05, .6, dd);
    L = I*g;
  } else {
    float t = clamp((uP - .515)/(.80 - .515), 0., 1.);
    float g = 11.*pow(.55/11., t);
    g = mix(g, .55 + .12*sin(uTime*1.3), smoothstep(.78, .90, uP));
    float R = 1.1*hyp * pow((24.*s)/(1.1*hyp), t);
    float dd = dP/R;
    float I = pow(1./(1. + dd*dd), 1.5);
    I *= 1. + .10*cos(atan(dvS.y, dvS.x)*9. + uP*6.0 + log(dd + .02)*3.) * smoothstep(.05, .6, dd);
    L = I*g;
    vec2 P2 = uCam + (uE2 - uAnchor)*s;
    float d2 = length(X - P2);
    float dd2 = d2/(18.*s);
    L += pow(1./(1. + dd2*dd2), 1.5) * .4 * smoothstep(.70, .82, uP);
  }
  col = 1. - (1. - col)*exp(-vec3(1., .27, .09)*L);
  col += (hash(gl_FragCoord.xy + vec2(uTime*37.0, uTime*17.0)) - .5) * (3./255.);
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader');
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
  } catch (e) { return; }
  gl.useProgram(prog);
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const UN = ['uPortrait', 'uDepthA', 'uBeach', 'uDepthB', 'uLens', 'uRes', 'uCam', 'uAnchor', 'uLC', 'uE2', 'uWH', 'uMouse',
    'uScale', 'uP', 'uCamS', 'uCamK', 'uCamE', 'uDp', 'uTime', 'uSel', 'uPortraitF', 'uHasLens', 'uHasDepth', 'uHasBeach', 'uBg', 'uLensRect'];
  const U = {};
  for (const n of UN) U[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(U.uPortrait, 0); gl.uniform1i(U.uDepthA, 1); gl.uniform1i(U.uBeach, 2); gl.uniform1i(U.uDepthB, 3); gl.uniform1i(U.uLens, 4);

  html.classList.add('fly');

  // ---------- textures ----------
  const T = {};
  const E = { hasPortrait: false, hasDepthA: false, hasDepthB: false, hasBeach: false, hasLens: false };
  function makeTex(r, g, b) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, 255]));
    return t;
  }
  T.portrait = makeTex(201, 66, 27); T.depthA = makeTex(89, 89, 89);
  T.beach = makeTex(75, 115, 144); T.depthB = makeTex(89, 89, 89);
  T.lens = makeTex(0, 0, 0);
  function upload(tex, bmp) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function fetchBitmap(url) {
    return fetch(url).then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.blob(); }).then((b) => createImageBitmap(b));
  }

  // ---------- geometry ----------
  const W = 3061, H = 1312;
  const G = [2074, 464], LC = [2005, 466], EN = [1940, 333], E2 = [1873, 360];
  const mqP = matchMedia('(max-aspect-ratio: 4/5)');
  const shotA = doc.querySelector('.sc.a .shot'), shotB = doc.querySelector('.sc.b .shot');
  const tA = doc.querySelector('.sc.a .t'), tB = doc.querySelector('.sc.b .t');
  const scB = doc.querySelector('.sc.b');
  const header = doc.querySelector('.top');
  const fade = doc.querySelector('.sc-b-fade');
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth01 = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const easeA = (t) => { t = clamp(t, 0, 1); return 0.5 * (t * t * (3 - 2 * t)) + 0.5 * t * t; };
  let vw = 1, vh = 1, dpr = 1, cw = 0, ch = 0;
  const L = { A: { s0: 1, P0x: 0, P0y: 0 }, B: { s0: 1, P0x: 0, P0y: 0 }, tA: { x: 0, y: 0 }, tB: { x: 0, y: 0 }, portrait: false };

  function basePos(el) {
    let x = 0, y = 0, n = el;
    while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y };
  }

  function layout() {
    if (dead) return;
    const pr = mqP.matches; L.portrait = pr;
    const st = stage.getBoundingClientRect();
    vw = Math.max(1, st.width); vh = Math.max(1, st.height);
    const ra = shotA.getBoundingClientRect(), rb = shotB.getBoundingClientRect();
    const jobs = [['A', ra, pr ? .77 : .34, pr ? .40 : .30, G], ['B', rb, pr ? .60 : .46, pr ? .60 : .35, EN]];
    for (const j of jobs) {
      const x = j[1].left - st.left, y = j[1].top - st.top, w = j[1].width, h = j[1].height;
      const s0 = Math.max(w / W, h / H);
      const Ox = x + (w - W * s0) * j[2], Oy = y + (h - H * s0) * j[3];
      L[j[0]] = { s0, P0x: Ox + j[4][0] * s0, P0y: Oy + j[4][1] * s0 };
    }
    L.tA = basePos(tA); L.tB = basePos(tB);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(vw * dpr)), h = Math.max(1, Math.round(vh * dpr));
    if (w !== cw || h !== ch) { cw = canvas.width = w; ch = canvas.height = h; gl.viewport(0, 0, cw, ch); }
  }

  // ---------- state ----------
  const S = { cur: 0, prev: 0, vel: 0, frozen: false, fixed: 0, mx: 0, my: 0, targetX: 0, targetY: 0, driftW: 1, haveMouse: false, lastMove: -1e9 };
  let rafId = 0, running = false, inView = true, dead = false, ready = false, lastT = 0;

  function setFrozen(v) {
    if (v === null || v === undefined || v === '') { S.frozen = false; return; }
    const n = +v;
    if (!isFinite(n)) return;
    S.frozen = true; S.fixed = clamp(n, 0, 1); S.cur = S.prev = S.fixed; S.vel = 0;
    ensureLoop();
  }
  const qp = new URLSearchParams(location.search);
  if (qp.has('p')) setFrozen(qp.get('p'));

  function rawP() {
    const total = flight.offsetHeight - window.innerHeight;
    if (total <= 1) return 0;
    const u = clamp(window.scrollY / total, 0, 1);
    return u * .90;
  }

  function fail() {
    if (dead) return;
    dead = true; running = false; ready = false;
    cancelAnimationFrame(rafId);
    html.classList.remove('fly', 'ready', 'on-b');
    EYE.ready = false;
    tA.style.cssText = tB.style.cssText = '';
    scB.style.visibility = ''; header.style.cssText = '';
    if (fade) fade.style.opacity = '';
  }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail(); });

  function cssRgb(name, fb) {
    let s = getComputedStyle(html).getPropertyValue(name).trim();
    if (!s) s = getComputedStyle(doc.body).getPropertyValue(name).trim();
    const m = /^#?([0-9a-f]{6})$/i.exec(s);
    if (!m) return fb;
    const n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const BG_A = cssRgb('--bgA', [.745, .271, .125]);
  const BG_B = cssRgb('--bgB', [.400, .549, .643]);

  // ---------- pointer ----------
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    S.targetX = ((e.clientX / window.innerWidth) - .5) * 2;
    S.targetY = ((e.clientY / window.innerHeight) - .5) * 2;
    S.haveMouse = true; S.lastMove = performance.now();
  }, { passive: true });

  function ensureLoop() {
    if (running || dead || doc.hidden || !inView) return;
    running = true; lastT = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function frame(now) {
    rafId = 0;
    if (dead || doc.hidden || !inView) { running = false; return; }
    const dt = Math.min(.1, Math.max(.001, (now - lastT) / 1000));
    lastT = now;
    const t = now / 1000;

    // progress
    const target = S.frozen ? S.fixed : rawP();
    if (S.frozen) S.cur = target;
    else S.cur += (target - S.cur) * (1 - Math.exp(-dt * 9));
    const p = S.cur;
    const dp = (p - S.prev) / dt; S.prev = p;
    S.vel += (dp - S.vel) * (1 - Math.exp(-dt * 12));
    const dpdt = Math.abs(S.vel) < .0005 ? 0 : S.vel;

    // mouse + drift
    const idle = !S.haveMouse || (now - S.lastMove) > 4000;
    S.driftW += ((idle ? 1 : 0) - S.driftW) * (1 - Math.exp(-dt * 1.5));
    const dx = Math.sin(t * .5) * .35, dy = Math.cos(t * .37) * .35;
    const desX = S.targetX * (1 - S.driftW) + dx * S.driftW;
    const desY = S.targetY * (1 - S.driftW) + dy * S.driftW;
    const mk = 1 - Math.exp(-dt * 4);
    S.mx += (desX - S.mx) * mk; S.my += (desY - S.my) * mk;

    // cameras
    const Cx = vw / 2, Cy = vh / 2, hyp = Math.hypot(vw, vh);
    const eA = easeA((p - .03) / (.505 - .03));
    const S1 = .5 * hyp / 70;
    const kA = Math.pow(S1 / L.A.s0, eA);
    const sA = L.A.s0 * kA;
    const wA = (1 - 1 / kA) / (1 - L.A.s0 / S1);
    const PAx = L.A.P0x + (Cx - L.A.P0x) * wA, PAy = L.A.P0y + (Cy - L.A.P0y) * wA;
    const tBe = clamp((p - .505) / (.88 - .505), 0, 1);
    const eB = Math.pow(1 - tBe, 1.6);
    const S1b = 4.2 * L.B.s0;
    const kB = Math.pow(S1b / L.B.s0, eB);
    const sB = L.B.s0 * kB;
    const wB = (1 - 1 / kB) / (1 - L.B.s0 / S1b);
    const PBx = L.B.P0x + (Cx - L.B.P0x) * wB, PBy = L.B.P0y + (Cy - L.B.P0y) * wB;

    // text A: glued to the wall (translate = P - P0*k + base*(k-1), scale k)
    const txA = PAx - L.A.P0x * kA + L.tA.x * (kA - 1), tyA = PAy - L.A.P0y * kA + L.tA.y * (kA - 1);
    tA.style.transform = `translate(${txA.toFixed(2)}px,${tyA.toFixed(2)}px) scale(${kA.toFixed(4)})`;
    const opA = 1 - clamp((kA - 1.5) / .7, 0, 1);
    tA.style.opacity = opA.toFixed(3);
    tA.style.visibility = opA <= 0 ? 'hidden' : 'visible';
    // text B
    const txB = PBx - L.B.P0x * kB + L.tB.x * (kB - 1), tyB = PBy - L.B.P0y * kB + L.tB.y * (kB - 1);
    tB.style.transform = `translate(${txB.toFixed(2)}px,${tyB.toFixed(2)}px) scale(${kB.toFixed(4)})`;
    const opB = 1 - clamp((kB - 1.04) / .21, 0, 1);
    tB.style.opacity = opB.toFixed(3);
    tB.style.visibility = opB <= .001 ? 'hidden' : 'visible';
    scB.style.visibility = opB > .001 ? 'visible' : 'hidden';
    // header
    const hOut = clamp((p - .04) / .05, 0, 1), hIn = clamp((p - .80) / .07, 0, 1);
    const hop = p < .505 ? 1 - hOut : hIn;
    header.style.opacity = hop.toFixed(3);
    header.style.visibility = hop <= .001 ? 'hidden' : 'visible';
    html.classList.toggle('on-b', p > .505);
    if (fade) fade.style.opacity = clamp((p - .78) / .12, 0, 1).toFixed(3);

    // draw
    const sel = p >= .505 ? 1 : 0;
    const camP = sel === 0 ? [PAx, PAy] : [PBx, PBy];
    const sCam = sel === 0 ? sA : sB, kCam = sel === 0 ? kA : kB, eCam = sel === 0 ? eA : eB;
    const anc = sel === 0 ? G : EN;
    const bg = sel === 0 ? BG_A : BG_B;
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.portrait);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.depthA);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T.beach);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.depthB);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, T.lens);
    gl.uniform2f(U.uRes, vw, vh);
    gl.uniform1f(U.uScale, dpr);
    gl.uniform1f(U.uP, p);
    gl.uniform2f(U.uCam, camP[0], camP[1]);
    gl.uniform1f(U.uCamS, sCam);
    gl.uniform1f(U.uCamK, kCam);
    gl.uniform1f(U.uCamE, eCam);
    gl.uniform2f(U.uAnchor, anc[0], anc[1]);
    gl.uniform2f(U.uLC, LC[0], LC[1]);
    gl.uniform2f(U.uE2, E2[0], E2[1]);
    gl.uniform2f(U.uWH, W, H);
    gl.uniform2f(U.uMouse, S.mx, S.my);
    gl.uniform1f(U.uDp, dpdt);
    gl.uniform1f(U.uTime, t);
    gl.uniform1f(U.uSel, sel);
    gl.uniform1f(U.uPortraitF, L.portrait ? 1 : 0);
    gl.uniform1f(U.uHasLens, E.hasLens ? 1 : 0);
    gl.uniform1f(U.uHasDepth, (sel === 0 ? E.hasDepthA : E.hasDepthB) ? 1 : 0);
    gl.uniform1f(U.uHasBeach, E.hasBeach ? 1 : 0);
    gl.uniform3f(U.uBg, bg[0], bg[1], bg[2]);
    gl.uniform4f(U.uLensRect, 1610, 241, 800, 450);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!ready && E.hasPortrait) { ready = true; EYE.ready = true; html.classList.add('ready'); }

    EYE.p = p;
    EYE.sA = { P: [PAx, PAy], s: sA, k: kA, e: eA };
    EYE.sB = { P: [PBx, PBy], s: sB, k: kB, e: eB };

    rafId = requestAnimationFrame(frame);
  }

  // ---------- wiring ----------
  window.addEventListener('scroll', ensureLoop, { passive: true });
  window.addEventListener('resize', () => { layout(); ensureLoop(); });
  if (window.ResizeObserver) new ResizeObserver(() => { layout(); }).observe(stage);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(() => { layout(); ensureLoop(); });
  window.addEventListener('load', () => { layout(); ensureLoop(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { inView = es[0].isIntersecting; if (inView) ensureLoop(); }, { threshold: 0 }).observe(stage);
  }
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) ensureLoop(); });

  // ---------- loading ----------
  const lensUrl = window.innerWidth <= 900 ? ROOT + 'img/lens-m.webp' : ROOT + 'img/lens.webp';
  Promise.allSettled([fetchBitmap(ROOT + 'img/portrait.webp'), fetchBitmap(ROOT + 'img/portrait-depth.webp')]).then((res) => {
    if (dead) return;
    const a = res[0], d = res[1];
    if (a.status !== 'fulfilled') return;
    upload(T.portrait, a.value); E.hasPortrait = true;
    if (d.status === 'fulfilled') { upload(T.depthA, d.value); E.hasDepthA = true; }
    ensureLoop();
    fetchBitmap(ROOT + 'img/beach.webp').then((b) => { if (dead) return; upload(T.beach, b); E.hasBeach = true; }).catch(() => {});
    fetchBitmap(ROOT + 'img/beach-depth.webp').then((b) => { if (dead) return; upload(T.depthB, b); E.hasDepthB = true; }).catch(() => {});
    fetchBitmap(lensUrl).then((b) => { if (dead) return; upload(T.lens, b); E.hasLens = true; }).catch(() => {});
  });

  layout();
  S.cur = S.prev = S.frozen ? S.fixed : rawP();
  ensureLoop();
})();
