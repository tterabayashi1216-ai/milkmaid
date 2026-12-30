import * as THREE from 'three';
import { rnd } from './textures.js';
import { skin, bowlSkin, paintAll, PATCH } from './skins.js';
import { lerp } from './config.js';
import { makeFlood } from './flood.js';
// 器。すべて回転体を変形して作る。rimY = 目標ライン、surface(f) = 充填率 f のときの液面

const spline = (pts, n) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n);

function make({ outer, inner, sx = 1, sz = 1, point = 0, sheer = 0, mat, rimY, extra, rate, surge = 0, wind = 0, blobs = false, name, flood, bleed = '#e8b48c' }) {
  const group = new THREE.Group();
  const O = spline(outer, 48), I = spline(inner, 48);
  const rim = rimY ?? inner[0][1];
  const outline = a => { const s = Math.sin(a); return [Math.cos(a) * sx, s * (point ? Math.abs(s) ** point : 1) * sz]; };
  const warp = geo => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), [ox, oz] = outline(a);
      p.setXYZ(i, r * ox, p.getY(i) + sheer * Math.abs(Math.cos(a)) ** 3 * Math.max(0, p.getY(i) / rim) ** 2, r * oz);
    }
    geo.computeVertexNormals();
    const n = geo.attributes.normal, m = geo.parameters.points.length, last = p.count - m;   // 背面の継ぎ目をなめらかに
    for (let i = 0; i < m; i++) { const v = new THREE.Vector3().fromBufferAttribute(n, i).add(new THREE.Vector3().fromBufferAttribute(n, last + i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); n.setXYZ(last + i, v.x, v.y, v.z); }
    return geo;
  };
  const body = new THREE.Mesh(warp(new THREE.LatheGeometry([...O, ...I], 168, Math.PI)), mat);
  mat.side = THREE.DoubleSide; body.castShadow = body.receiveShadow = true; group.add(body);
  // 大洪水のとき、フチを越えて外を垂れる牛乳
  const oTop = O[O.length - 1], over = flood ? spline(flood, 40) : [...O].reverse().filter(p => p.x > .02).map(p => new THREE.Vector2(p.x + .004, p.y));
  const top = Math.max(rim, oTop.y), lipPts = spline([[I[0].x - .05, rim - .006], [I[0].x, rim + .004], [(I[0].x + oTop.x) / 2, top + .004], [oTop.x, oTop.y + .003]], 10);
  const addFlood = balls => { const f = makeFlood({ profile: [...lipPts, ...over], lipN: lipPts.length, outline, top, balls, seed: name.length + sx, lift: (a, y = top) => sheer * Math.abs(Math.cos(a)) ** 3 * Math.max(0, y / rim) ** 2 }); group.add(f.mesh); return f; };
  const rAt = y => {   // 内壁の半径（inner はフチ→底の順）
    for (let i = 1; i < I.length; i++) if (I[i].y <= y) { const a = I[i - 1], b = I[i]; return lerp(b.x, a.x, (y - b.y) / Math.max(1e-5, a.y - b.y)); }
    return I[I.length - 1].x;
  };
  const bottom = I[I.length - 1].y;
  // 目標ライン
  const pts = []; const rr = rAt(rim) - 0.013;
  for (let i = 0; i < 180; i++) { const [x, z] = outline(i / 180 * Math.PI * 2); pts.push(new THREE.Vector3(x * rr, rim + 0.006, z * rr)); }
  const ring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 360, 0.0125, 8, true),
    new THREE.MeshBasicMaterial({ color: '#ffc34d' }));
  group.add(ring);
  extra?.(group); paintAll(group);
  const fl = addFlood(flood ? group.children.filter(c => c.geometry?.type === 'SphereGeometry').map(c => ({ x: c.position.x, y: c.position.y, z: c.position.z, r: c.geometry.parameters.radius })) : null);
  return { group, bleed, flood: fl, sx, sz, rimY: rim, outline, ring, rate, surge, wind, blobs, name, surface: f => { const y = lerp(bottom + 0.012, rim, Math.min(f, 1)); return { y, r: rAt(y) + 0.02 }; } };
}

const ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; return m; };

export const vessels = {
  // 1. 素焼きのボウル
  bowl: () => make({
    name: '素焼きの鉢', bleed: '#dc9468', rate: 0.25,
    outer: [[0.001, 0], [0.3, 0], [0.33, 0.04], [0.5, 0.22], [0.62, 0.44], [0.7, 0.5], [0.71, 0.54]],
    inner: [[0.62, 0.53], [0.56, 0.42], [0.45, 0.22], [0.28, 0.1], [0.001, 0.08]],
    // 原画の鉢：外は黒褐色の釉薬、内は素焼き
    mat: new THREE.MeshStandardMaterial({ map: bowlSkin(), roughness: 0.5 }),
    extra: g => { for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 20, 48), new THREE.MeshStandardMaterial({ color: '#6e3422', roughness: .5 })); h.position.set(s * 0.71, 0.4, 0); h.rotation.x = 0.5; h.castShadow = true; g.add(h); } },
  }),
  // 2-a. 巨大な木靴
  klomp: () => {
    const wood = new THREE.MeshStandardMaterial({ map: skin(PATCH.bodice, '#c69a48', { gain: .6 }), roughness: 0.7 });
    return make({
      name: '巨大な木靴', bleed: '#ecc878', rate: 0.27, sx: 1.22, sz: 0.86, sheer: 0.05,
      outer: [[0.001, -0.12], [0.45, -0.12], [0.6, 0.05], [0.69, 0.35], [0.66, 0.6], [0.63, 0.66]],
      inner: [[0.56, 0.64], [0.59, 0.4], [0.5, 0.15], [0.3, 0.04], [0.001, 0.02]], mat: wood,
      extra: g => {
        const geo = new THREE.SphereGeometry(1, 96, 64), p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = Math.max(0, -x);      // つま先を細く反らせる
          p.setXYZ(i, x * 0.72 - t * t * 0.28, y * 0.4 * (1 - t * t * 0.55) + t ** 3 * 0.55, z * 0.56 * (1 - t * t * 0.62));
        }
        geo.computeVertexNormals(); const toe = new THREE.Mesh(geo, wood); toe.position.set(-0.98, 0.28, 0); toe.castShadow = toe.receiveShadow = true; g.add(toe);
        const red = new THREE.MeshStandardMaterial({ color: '#a8331f', roughness: .6 }), blue = new THREE.MeshStandardMaterial({ color: '#2c5490', roughness: .6 });
        for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.add(ball(0.075, i % 2 ? red : blue, -1.05 + Math.cos(a) * 0.1, 0.62 + Math.cos(a) * -0.02, 0.18 + Math.sin(a) * 0.1, 1, .5, 1)); }
        g.add(ball(0.06, new THREE.MeshStandardMaterial({ color: '#fff3d0' }), -1.05, 0.65, 0.18, 1, .6, 1));
      },
    });
  },
  // 2-b. 小舟（波で注ぎ量がうねる）
  boat: () => make({
    name: '運河の小舟', bleed: '#c08e62', rate: 0.25, surge: 0.4, sx: 1.7, sz: 0.95, point: 0.45, sheer: 0.3,
    outer: [[0.001, -0.15], [0.35, -0.14], [0.55, 0.1], [0.68, 0.42], [0.7, 0.5]],
    inner: [[0.63, 0.49], [0.58, 0.36], [0.45, 0.12], [0.25, 0.03], [0.001, 0.02]],
    mat: new THREE.MeshStandardMaterial({ map: skin(PATCH.wood, '#7d5232', { gain: 1.2, repeat: [3, 1], extra: (c, w, h) => { for (let i = 1; i < 9; i++) { const y = i * h / 9, g = c.createLinearGradient(0, y - 7, 0, y + 9); g.addColorStop(0, '#1d100800'); g.addColorStop(.45, '#1d1008d0'); g.addColorStop(.6, '#b98a5a50'); g.addColorStop(1, '#b98a5a00'); c.fillStyle = g; c.fillRect(0, y - 7, w, 16); } } }), roughness: 0.75 }),
    extra: g => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.1, 8), new THREE.MeshStandardMaterial({ color: '#4a2f1b' })); pole.position.set(-1.08, 1.1, 0); pole.castShadow = true; g.add(pole);
      ['#a8331f', '#efe6d2', '#2c5490'].forEach((c, i) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.1), new THREE.MeshStandardMaterial({ color: c, side: 2 })); f.position.set(-0.86, 1.58 - i * 0.1, 0); g.add(f); });
    },
  }),
  // 3-a. 三日月（仰向け）
  moon: () => make({
    name: '仰向けの三日月', bleed: '#f3e2a0', rate: 0.26, wind: 1, sx: 1.45, sz: 0.9, point: 0.25, sheer: 0.5,
    outer: [[0.001, -0.2], [0.3, -0.16], [0.52, 0.03], [0.65, 0.3], [0.68, 0.5]],
    inner: [[0.64, 0.5], [0.58, 0.36], [0.44, 0.19], [0.24, 0.09], [0.001, 0.07]],
    mat: (() => { const map = skin(PATCH.wall, '#ecd694', { gain: 1.3, extra: (c, w, h) => { for (let i = 0; i < 26; i++) { const x = rnd(0, w), y = rnd(0, h), q = rnd(8, 26), g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, i % 2 ? '#b0945ab0' : '#fff6d290'); g.addColorStop(.7, i % 2 ? '#c4a86a80' : '#fff6d240'); g.addColorStop(1, '#e8d08e00'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); } } }); return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffd98a', emissiveIntensity: 0.35, roughness: 0.9 }); })(),
  }),
  // 3-b. 雲の器
  cloud: () => {
    const m = new THREE.MeshStandardMaterial({ map: skin(PATCH.wall, '#98a0cc', { gain: 1.1, repeat: [1, 1] }), roughness: 1, emissive: '#3a3f74', emissiveIntensity: 0.4 });
    return make({
      name: '雲の盃', bleed: '#a9b2e4', rate: 0.31, wind: 1.5, sx: 1.15, flood: [[0.72, 0.5], [0.9, 0.53], [1.07, 0.47], [1.2, 0.3], [1.25, 0.1], [1.2, -0.12], [1.1, -0.3]],
      outer: [[0.001, -0.1], [0.5, -0.05], [0.68, 0.2], [0.7, 0.48]], inner: [[0.63, 0.5], [0.6, 0.38], [0.46, 0.18], [0.25, 0.08], [0.001, 0.06]], mat: m,
      extra: g => {
        for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, r = rnd(0.24, 0.33); g.add(ball(r, m, Math.cos(a) * 1.06, rnd(0.1, 0.24), Math.sin(a) * 0.93)); }
        for (let i = 0; i < 20; i++) { const a = rnd(0, 6.283), d = rnd(0.7, 1.15); g.add(ball(rnd(0.25, 0.4), m, Math.cos(a) * d * 1.2, rnd(-0.35, -0.12), Math.sin(a) * d)); }
      },
    });
  },
  // 4. 銀河の盃
  chalice: () => {
    const gold = new THREE.MeshStandardMaterial({ map: skin(PATCH.bodice, '#c4974a', { gain: .65 }), roughness: 0.4, metalness: 0.25, emissive: '#5a3a10', emissiveIntensity: 0.5 });
    return make({
      name: '銀河の盃', bleed: '#eec172', rate: 0.25, blobs: true,
      outer: [[0.001, -0.62], [0.42, -0.62], [0.4, -0.56], [0.12, -0.46], [0.07, -0.25], [0.13, -0.12], [0.09, 0.0], [0.4, 0.12], [0.62, 0.36], [0.7, 0.68]],
      inner: [[0.65, 0.67], [0.58, 0.42], [0.42, 0.24], [0.22, 0.15], [0.001, 0.13]], mat: gold,
      extra: g => { ['#4f7fd0', '#b03a5a', '#58b090'].forEach((c, k) => { for (let i = 0; i < 4; i++) { const a = (i * 3 + k) / 12 * 6.283; const b = ball(0.045, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: .2 }), Math.cos(a) * 0.672, 0.5, Math.sin(a) * 0.672); g.add(b); } }); },
    });
  },
};
