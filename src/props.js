import * as THREE from 'three';
import { paintMat } from './layers.js';
import { paintAll } from './skins.js';
import { canvas, toTexture, oil, oilMat, strokes, rnd } from './textures.js';
// 背景で使い回す小道具

export function mesh(geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  if (o.r) m.rotation.set(...o.r); if (o.s) m.scale.set(...o.s);
  m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true; return m;
}
export const flat = (hex, o = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, ...o });

export function framed(painting, h = 2.2) {
  const g = new THREE.Group(), w = h * painting.aspect;
  const pic = mesh(new THREE.PlaneGeometry(w, h), paintMat(painting.texture), 0, 0, 0.02, { cast: false });
  pic.renderOrder = -4; g.add(pic); g.userData.pic = pic;
  const ebony = oilMat('#2b1d14', { n: 300, angle: 0, varL: 0.05 }, { roughness: 0.4 }), gold = flat('#b98a35', { roughness: 0.35, metalness: 0.4 });
  const bar = (W, H, D, x, y, m) => g.add(mesh(new THREE.BoxGeometry(W, H, D), m, x, y, D / 2 - 0.03));
  const t = h * 0.085, i = h * 0.018;
  for (const s of [-1, 1]) { bar(w + 2 * (t + i), t, 0.16, 0, s * (h / 2 + i + t / 2), ebony); bar(t, h + 2 * i, 0.16, s * (w / 2 + i + t / 2), 0, ebony); bar(w + 2 * i, i, 0.1, 0, s * (h / 2 + i / 2), gold); bar(i, h, 0.1, s * (w / 2 + i / 2), 0, gold); }
  g.add(mesh(new THREE.PlaneGeometry(w + 2 * t, h + 2 * t), ebony, 0, 0, -0.03, { r: [0, Math.PI, 0] }));
  paintAll(g); return g;
}

const cowTex = () => toTexture(canvas(256, 128, (g, w, h) => { g.fillStyle = '#ece4d2'; g.fillRect(0, 0, w, h); strokes(g, w, h, '#ece4d2', { n: 200 }); g.fillStyle = '#2c241f'; for (let i = 0; i < 11; i++) { g.beginPath(); g.ellipse(rnd(0, w), rnd(10, h - 10), rnd(12, 30), rnd(9, 22), rnd(0, 3), 0, 7); g.fill(); } }));
let _cow;
export function cow() {
  if (_cow) return _cow.clone();
  const g = _cow = new THREE.Group(), hide = new THREE.MeshStandardMaterial({ map: cowTex(), roughness: 0.9 }), pink = flat('#d79a8a'), dark = flat('#2c241f'), sph = new THREE.SphereGeometry(1, 18, 14);
  g.add(mesh(sph, hide, 0, 0.62, 0, { s: [0.58, 0.33, 0.29] }), mesh(sph, hide, -0.62, 0.85, 0, { s: [0.21, 0.17, 0.15], r: [0, 0, 0.4] }), mesh(sph, pink, -0.79, 0.78, 0, { s: [0.1, 0.09, 0.115] }), mesh(sph, pink, 0.2, 0.36, 0, { s: [0.14, 0.12, 0.12] }));
  for (const s of [-1, 1]) {
    g.add(mesh(sph, dark, -0.52, 0.97, s * 0.17, { s: [0.04, 0.05, 0.11] }), mesh(new THREE.ConeGeometry(0.03, 0.13, 8), flat('#e8dcb8'), -0.55, 1.05, s * 0.08), mesh(sph, dark, -0.7, 0.9, s * 0.115, { s: [0.022, 0.022, 0.022] }));
    for (const x of [-0.33, 0.35]) g.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.44, 8), hide, x, 0.22, s * 0.15));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.4, 6), hide, 0.6, 0.6, 0, { r: [0, 0, 0.3] }));
  return g.clone();
}

export function windmill() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.44, 1.35, 8), oilMat('#7b5236', { n: 400, angle: 1.5 }), 0, 0.67, 0), mesh(new THREE.SphereGeometry(0.3, 16, 10, 0, 6.3, 0, 1.6), oilMat('#3f4a3f', { n: 200 }), 0, 1.33, 0), mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 12), flat('#d9cdb0'), 0, 0.55, 0));
  const sails = new THREE.Group(); sails.position.set(0, 1.42, 0.36);
  const cloth = new THREE.MeshStandardMaterial({ side: 2, roughness: 1, map: toTexture(canvas(64, 256, (c, w, h) => { c.fillStyle = '#e6d9b8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5b3b22'; c.lineWidth = 6; c.strokeRect(0, 0, w, h); c.lineWidth = 3; for (let y = 0; y < h; y += 26) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } })) });
  for (let i = 0; i < 4; i++) { const s = new THREE.Group(); s.rotation.z = i * Math.PI / 2; s.add(mesh(new THREE.BoxGeometry(0.035, 1.0, 0.03), flat('#4a2f1b'), 0, 0.5, 0), mesh(new THREE.PlaneGeometry(0.2, 0.78), cloth, 0.11, 0.58, 0.01)); sails.add(s); }
  g.add(sails); g.userData.sails = sails; return g;
}

export function waterwheel() {
  const g = new THREE.Group(), w = oilMat('#5a3a22', { n: 300 });
  for (const z of [-0.12, 0.12]) g.add(mesh(new THREE.TorusGeometry(0.5, 0.035, 8, 28), w, 0, 0, z));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.add(mesh(new THREE.BoxGeometry(0.2, 0.025, 0.28), w, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0, { r: [0, 0, a] })); if (i < 4) g.add(mesh(new THREE.BoxGeometry(1, 0.035, 0.05), w, 0, 0, 0, { r: [0, 0, i * Math.PI / 4] })); }
  return g;
}

const facades = {};
function facade(hex) {
  return facades[hex] ??= toTexture(canvas(256, 512, (g, w, h) => {
    g.fillStyle = hex; g.fillRect(0, 0, w, h); strokes(g, w, h, hex, { n: 500, angle: 0, len: 26, varL: 0.07 });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      if (r === 3 && c === 1) continue; const x = 28 + c * 74, y = 130 + r * 94;
      if (r === 0 && c !== 1) continue;
      g.fillStyle = '#efe6d2'; g.fillRect(x - 5, y - 5, 62, 66); g.fillStyle = rnd() > .75 ? '#f0c462' : '#2a3a4a'; g.fillRect(x, y, 52, 56);
      g.fillStyle = '#efe6d2'; g.fillRect(x + 24, y, 4, 56); g.fillRect(x, y + 24, 52, 4); g.fillStyle = '#8c2f22'; g.fillRect(x - 14, y, 8, 56);
    }
    g.fillStyle = '#efe6d2'; g.fillRect(98, 402, 60, 110); g.fillStyle = '#274a3a'; g.fillRect(104, 410, 48, 102);
  }));
}
// 階段破風の家
export function house(hex, w = 0.62, h = 1.35, dep = 0.6) {
  const s = new THREE.Shape(), n = 4, top = h * 0.72, st = w / 2 / (n + 0.6), sh = (h - top) / n;
  s.moveTo(-w / 2, 0); s.lineTo(-w / 2, top);
  for (let i = 0; i < n; i++) { s.lineTo(-w / 2 + st * i, top + sh * (i + 1)); s.lineTo(-w / 2 + st * (i + 1), top + sh * (i + 1)); }
  for (let i = n; i > 0; i--) { s.lineTo(w / 2 - st * i, top + sh * i); s.lineTo(w / 2 - st * (i - 1), top + sh * i); }
  s.lineTo(w / 2, top); s.lineTo(w / 2, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: dep, bevelEnabled: false }), uv = geo.attributes.uv;
  const p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
  const g = new THREE.Group(); g.add(mesh(geo, new THREE.MeshStandardMaterial({ map: facade(hex), roughness: 0.9 }), 0, 0, -dep));
  const roof = flat('#8a3f28'); for (const k of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(w * 0.62, 0.03, dep * 0.9), roof, k * w * 0.24, top + (h - top) * 0.36, -dep * 0.55, { r: [0, 0, -k * Math.atan2((h - top) * 0.9, w / 2)] }));
  return g;
}

export function dust(n, box, color, size = 0.03) {
  const p = new Float32Array(n * 3), sd = new Float32Array(n);
  for (let i = 0; i < n; i++) { p.set([rnd(box[0], box[1]), rnd(box[2], box[3]), rnd(box[4], box[5])], i * 3); sd[i] = rnd(0, 100); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('sd', new THREE.BufferAttribute(sd, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(color) }, s: { value: size }, h: { value: 500 } },
    vertexShader: 'attribute float sd;uniform float t,s,h;varying float a;void main(){vec3 p=position;p.x+=sin(t*.21+sd)*.22;p.y+=sin(t*.16+sd*2.)*.25;p.z+=cos(t*.19+sd*3.)*.2;a=.35+.65*pow(.5+.5*sin(t*.7+sd*5.),2.);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=max(1.5,s*h*(.5+.5*fract(sd))/-v.z);}',
    fragmentShader: 'uniform vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,a*smoothstep(.5,.0,d));}',
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.tick = t => { m.uniforms.t.value = t; m.uniforms.h.value = innerHeight * 1.5; }; return o;
}
