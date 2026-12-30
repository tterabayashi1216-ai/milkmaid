import * as THREE from 'three';
import { canvas, toTexture, strokes } from './textures.js';
// 原画から切り抜いた絵を、奥行きの違う板として並べる。
// 座標は原画のピクセル（1920x2153）。基準カメラから見ると、原画と同じ構図にぴったり重なる。

export const PPU = 270;                       // 原画 270px = 世界の 1
export const ORIGIN = [675, 1430];            // 鉢の底（世界の原点）にあたる原画の位置
export const LIFT = 230;                      // 注ぐ高さを稼ぐため、人物を原画より持ち上げる量
export const PITCH = 0.297;
const U = new THREE.Vector3(0, Math.cos(PITCH), -Math.sin(PITCH)), F = new THREE.Vector3(0, -Math.sin(PITCH), -Math.cos(PITCH));
export const onPlane = (px, py, out = new THREE.Vector3()) => out.set((px - ORIGIN[0]) / PPU, 0, 0).addScaledVector(U, (ORIGIN[1] - py) / PPU);
const CAM = onPlane(900, 900).addScaledVector(F, -12);
// 原画の点 → 奥行き z の垂直面上の世界座標
export function toWorld(px, py, z, out = new THREE.Vector3()) { onPlane(px, py, out).sub(CAM); const s = (z - CAM.z) / out.z; return out.multiplyScalar(s).add(CAM); }

const FILES = {
  painting: [1920, 2153, '#8f8668', '../milkmaid.jpg'], bg: [1024, 689, '#b9b29b'], detail: [512, 512, '#808080'],
  maid: [450, 1050, '#27509a'], table: [780, 500, '#23413f'], tankard: [230, 206, '#22355c'],
  basket: [317, 416, '#9a6a34'], pail: [175, 327, '#7a5a38'], stove: [290, 259, '#6d5230'], bread: [192, 192, '#cda56a'], loaf: [535, 311, '#8a5a34'],
};
export const art = {};
// 画像が欠けていても止まらないよう、フェルメール風の色の仮テクスチャで代用する
function placeholder(name, w, h, hex) {
  return canvas(w, h, g => {
    if (name === 'detail') { g.fillStyle = hex; g.fillRect(0, 0, w, h); return; }
    const box = name === 'bg' || name === 'painting'; if (!box) { g.beginPath(); g.ellipse(w / 2, h / 2, w * .46, h * .48, 0, 0, 7); g.clip(); }
    g.fillStyle = hex; g.fillRect(0, 0, w, h); strokes(g, w, h, hex, { n: 900 });
    if (name === 'maid') { g.fillStyle = '#d3a02c'; g.fillRect(0, h * .17, w, h * .2); g.fillStyle = '#e9e2d2'; g.beginPath(); g.arc(w * .65, h * .09, w * .2, 0, 7); g.fill(); g.fillStyle = '#8f4a2a'; g.beginPath(); g.arc(w * .14, h * .41, w * .13, 0, 7); g.fill(); strokes(g, w, h, '#a98a4c', { n: 200 }); }
  });
}
export async function loadArt() {
  await Promise.all(Object.entries(FILES).map(([k, [w, h, c, src]]) => new Promise(res => {
    const im = new Image(), done = img => { const t = art[k] = toTexture(img); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; res(); };
    im.onload = () => done(im); im.onerror = () => done(placeholder(k, w, h, c)); im.src = 'assets/cut/' + (src || k + '.webp');
  })));
}

// 原画の色をそのまま出す材質。α に 0 を書き、後段の油絵フィルタを素通りさせる
export function paintMat(map, { warp = '', opaque = false, extra = '', head = '', uvWarp = '' } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { map: { value: map }, uTint: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0, 0, 0) }, uT: { value: 0 }, uTilt: { value: 0 }, uEx: { value: 0 }, uDx: { value: new THREE.Vector3() }, uDy: { value: new THREE.Vector3() }, uOp: { value: 1 } },
    vertexShader: `attribute vec2 px;varying vec2 vUv;varying vec2 vPx;uniform float uT,uTilt,uEx;uniform vec3 uDx,uDy;
      vec2 rot(vec2 p,vec2 c,float a){p-=c;float s=sin(a),k=cos(a);return vec2(p.x*k-p.y*s,p.x*s+p.y*k)+c;}
      void main(){vUv=uv;vPx=px;vec3 q=position;${warp ? `vec2 o=px;${warp};q+=uDx*(o.x-px.x)+uDy*(o.y-px.y);` : ''}gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
    fragmentShader: `uniform sampler2D map;uniform vec3 uTint,uAmb;uniform float uOp,uT;varying vec2 vUv;varying vec2 vPx;${head}
      void main(){vec2 u=vUv;if(u.x>1.)u.x=2.-u.x;${uvWarp}vec4 c=texture2D(map,clamp(u,.001,.999));${opaque ? 'c.a=1.;' : ''}if(c.a*uOp<.03)discard;c.rgb=c.rgb*uTint+uAmb*(.35+c.rgb);${extra}gl_FragColor=vec4(c.rgb,c.a*uOp);}`,
  });
}

// 原画の矩形 [x,y,w,h] を奥行き z に置く。view は実際に張る範囲（はみ出しは端の色を引き伸ばす）
export function layer(map, [x, y, w, h], z, { lift = 0, order = 0, seg = 24, view, ...opt } = {}) {
  const [vx, vy, vw, vh] = view || [x, y, w, h], sx = seg, sy = Math.max(4, Math.round(seg * vh / vw));
  const geo = new THREE.PlaneGeometry(1, 1, sx, sy), p = geo.attributes.position, uv = geo.attributes.uv, px = new Float32Array(p.count * 2), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const X = vx + (p.getX(i) + .5) * vw, Y = vy + (.5 - p.getY(i)) * vh; toWorld(X, Y - lift, z, v); p.setXYZ(i, v.x, v.y, v.z);
    uv.setXY(i, (X - x) / w, 1 - (Y - y) / h); px[i * 2] = X; px[i * 2 + 1] = Y;
  }
  geo.setAttribute('px', new THREE.BufferAttribute(px, 2)); geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, paintMat(map, opt)); m.renderOrder = order; m.frustumCulled = false; return m;
}

// 舞台に浮かべる切り抜き（かご・桶・足温器・パンなど）
export function sprite(name, h, order = -4) {
  const im = art[name].image, m = new THREE.Mesh(new THREE.PlaneGeometry(h * im.width / im.height, h), paintMat(art[name])); m.renderOrder = order; m.material.uniforms.uOp.value = 1; return m;
}

// 女が抜け出したあとの台所の絵（2面以降の額縁に入れる）
export function emptyKitchen() {
  return canvas(960, 1076, g => {
    g.scale(.5, .5); const bg = art.bg.image, k = bg.width / 3200; g.drawImage(bg, 520 * k, 0, 1920 * k, bg.height, 0, 0, 1920, 2153);
    g.drawImage(art.tankard.image, 292, 1206, 230, 206); const t = art.table.image, q = t.width / 1560; g.drawImage(t, 400 * q, 0, 1160 * q, 803 * q, 0, 1350, 1160, 803);
  });
}

// 加算合成が α（＝原画の目印）を汚さないようにする
export function fixAdditive(root) {
  root.traverse(o => { const m = o.material; if (m && m.blending === THREE.AdditiveBlending) Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); });
}
