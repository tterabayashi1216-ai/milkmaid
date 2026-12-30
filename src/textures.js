import * as THREE from 'three';
// 筆致のあるテクスチャをすべて Canvas で生成する

let seed = 7;
export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function toTexture(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// 基準色のまわりで色相・明度をゆらした筆致を重ねる
export function strokes(g, w, h, base, { n = 900, len = 40, wid = 9, varL = 0.09, varH = 0.02, angle = null, alpha = 0.35 } = {}) {
  const c = new THREE.Color(base), hsl = {}, o = new THREE.Color();
  c.getHSL(hsl, THREE.SRGBColorSpace);
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    o.setHSL((hsl.h + rnd(-varH, varH) + 1) % 1, Math.min(1, hsl.s * rnd(0.8, 1.2)), Math.min(1, Math.max(0, hsl.l + rnd(-varL, varL))), THREE.SRGBColorSpace);
    g.strokeStyle = '#' + o.getHexString(); g.globalAlpha = alpha * rnd(0.4, 1);
    g.lineWidth = wid * rnd(0.3, 1.2);
    const a = angle === null ? rnd(0, 6.28) : angle + rnd(-0.25, 0.25), l = len * rnd(0.4, 1.2);
    const x = rnd(0, w), y = rnd(0, h), dx = Math.cos(a) * l, dy = Math.sin(a) * l;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx / 2 + rnd(-6, 6), y + dy / 2 + rnd(-6, 6), x + dx, y + dy); g.stroke();
  }
  g.globalAlpha = 1;
}
// 原画の壁から取り出した筆致とひび割れを、作った質感にも重ねる
let grain = null; export const setGrain = im => { grain = im; };
export function oil(base, opt = {}) {
  const s = opt.size || 256;
  return toTexture(canvas(s, s, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    strokes(g, w, h, base, opt);
    opt.extra?.(g, w, h);
    if (grain) { g.globalCompositeOperation = 'hard-light'; g.globalAlpha = opt.grain ?? 0.8; g.drawImage(grain, 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }), opt.repeat || [1, 1]);
}
export function oilMat(base, opt = {}, mat = {}) {
  return new THREE.MeshStandardMaterial({ map: oil(base, opt), roughness: 0.85, ...mat });
}

export const softDot = toTexture(canvas(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.5)'); r.addColorStop(0.45, 'rgba(255,255,255,.14)'); r.addColorStop(0.7, 'rgba(255,255,255,.03)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
}));

export const rays = toTexture(canvas(512, 512, (g) => {
  g.translate(256, 256);
  for (let i = 0; i < 46; i++) {
    const a = rnd(0, 6.283), l = rnd(120, 256), w = rnd(0.01, 0.055);
    const r = g.createRadialGradient(0, 0, 10, 0, 0, l);
    r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, l, a - w, a + w); g.fill();
  }
}));

export const shaft = toTexture(canvas(128, 256, (g) => {
  const img = g.createImageData(128, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) {
    const u = x / 127, v = y / 255;
    const e = Math.sin(Math.PI * u) ** 1.5 * (0.7 + 0.3 * Math.sin(u * 23)) * (1 - v) ** 1.3 * Math.min(1, v * 12);
    img.data.set([255, 255, 255, 255 * e], (y * 128 + x) * 4);
  }
  g.putImageData(img, 0, 0);
}));

