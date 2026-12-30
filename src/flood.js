import * as THREE from 'three';
import { milky } from './milkskin.js';
import { clamp, lerp, smooth } from './config.js';
// 大洪水：フチを越え、器の外側を薄い膜と細い筋になって流れ落ちる牛乳。
// 器の表面に沿った網目を先に作っておき、毎フレーム「膜の厚み」だけを変える。
// 牛乳の届かない所（ed < 0）は画素ごとに切り抜くので、縁はなめらかな曲線になる。

export const FLOOD = {
  gravity: 5.5,      // 流れ落ちる速さ（大きいほどさらさら）
  film: 0.0075,      // 膜の厚み（大きいほどとろみが出る）
  rivulet: 0.013,    // 筋の盛り上がり
  wave: 0.42,        // 表面を走る波の強さ
  gush: 1.05,        // どっと溢れている秒数。過ぎると勢いが落ちて膜が薄くなる
};
const NA = 340, NB = 30, DRIPS = 15;

export function makeFlood({ profile, lipN, outline, lift, top, balls = null, seed = 1 }) {
  let q = seed * 7.13; const rnd = () => { q = (q * 16.807 + 3.1) % 97.3; return (q * 13.7) % 1; };
  // ---- 断面 ---- 長さ L と、角で割れないようにならした法線
  const n = profile.length, L = [0], T = []; for (let i = 1; i < n; i++) { const d = profile[i].clone().sub(profile[i - 1]); L.push(L[i - 1] + d.length()); T.push(d.normalize()); }
  const nor = profile.map((_, i) => { const a = T[Math.max(0, i - 1)], b = T[Math.min(n - 2, i)], v = new THREE.Vector2(-(a.y + b.y), a.x + b.x).normalize(), c = Math.max(.6, v.x * -b.y + v.y * b.x); return v.multiplyScalar(1 / c); });
  let last = n - 1; for (let i = lipN + 1; i < n; i++) if (T[i - 1].x < -.97) { last = i - 1; break; }          // 底の裏は見えないので作らない
  const rimLen = L[lipN - 1], total = L[last], rows = [...L.slice(0, lipN)]; for (let j = 1; j <= NB; j++) rows.push(rimLen + (total - rimLen) * j / NB);
  const NR = rows.length, at = d => { let i = 1; while (i < last && L[i] < d) i++; const k = clamp((d - L[i - 1]) / (L[i] - L[i - 1] || 1)); return { r: lerp(profile[i - 1].x, profile[i].x, k), y: lerp(profile[i - 1].y, profile[i].y, k), nr: lerp(nor[i - 1].x, nor[i].x, k), ny: lerp(nor[i - 1].y, nor[i].y, k) }; };
  const sec = rows.map(at); let free = NR - 1; for (let j = lipN; j < NR; j++) if (sec[j].ny < -.6) { free = j; break; }   // free：しずくが離れて落ちる高さ
  // いちど細い所（盃の脚など）で合流した筋は、広がっても分かれない
  let rMin = 9; const merge = sec.map((s, j) => { if (j >= lipN) rMin = Math.min(rMin, s.r); return j < lipN ? 0 : smooth(.42, .16, rMin) * smooth(0, 1, (rows[j] - rimLen) / .2); });

  // ---- 筋 ---- 幅は角度でなく実寸。少し蛇行する
  const drips = Array.from({ length: DRIPS }, (_, i) => ({ a: (i + rnd()) / DRIPS * Math.PI * 2, w: .04 + rnd() ** 2 * .12, s: .55 + rnd() * .45, p: rnd() * 6.28 }));
  const N = NA * NR, B = new Float32Array(N * 3), D = new Float32Array(N * 3), S = new Float32Array(N), TA = new Float32Array(N), PH = new Float32Array(N), E = new Float32Array(N), LIPK = new Float32Array(NR), W = new Float32Array(NA);
  for (let j = 0; j < NR; j++) LIPK[j] = 1 - smooth(rimLen * .9, rimLen + .07, rows[j]);
  for (let i = 0; i < NA; i++) {
    const a = i / NA * Math.PI * 2, [ox, oz] = outline(a), up = lift(a) / top ** 2; W[i] = 1 - smooth(.02, .2, lift(a)); const stop = .2 + .09 * Math.sin(a * 3 + seed * 3) + .06 * Math.sin(a * 8 + seed) + .03 * Math.sin(a * 19);       // せり上がった舳先や三日月の先からは溢れない
    for (let j = 0; j < NR; j++) {
      const s = sec[j], d = Math.max(0, rows[j] - rimLen), o = i * NR + j; let off = 0, x = s.r * ox, y = s.y + (s.y > 0 ? up * s.y * s.y : 0), z = s.r * oz, nx = s.nr * ox, ny = s.ny, nz = s.nr * oz;
      if (balls && j >= lipN) {   // 雲：外から内へ線を飛ばし、最初に当たった球の表面に沿わせる
        const l = Math.hypot(nx, ny, nz), ux = nx / l, uy = ny / l, uz = nz / l; let best = 1e9, hit = null;
        for (const b of balls) { const qx = x + ux * .6 - b.x, qy = y + uy * .6 - b.y, qz = z + uz * .6 - b.z, h = qx * ux + qy * uy + qz * uz, c = qx * qx + qy * qy + qz * qz - b.r * b.r, e = h * h - c; if (e > 0) { const t = h - Math.sqrt(e); if (t > 0 && t < best && t < 1.1) { best = t; hit = b; } } }
        if (hit) { x += ux * (.6 - best); y += uy * (.6 - best); z += uz * (.6 - best); nx = (x - hit.x) / hit.r; ny = (y - hit.y) / hit.r; nz = (z - hit.z) / hit.r; } else off = 1;      // 雲のすき間には張らない
      }
      B.set([x, y, z], o * 3); D.set([nx, ny, nz], o * 3);
      let v = 0; for (const p of drips) { let e = Math.abs(a - p.a - .05 * Math.sin(d * 7 + p.p) * smooth(0, .3, d)); e = Math.min(e, Math.PI * 2 - e) * Math.max(.12, s.r) / p.w; if (e < 3) v = Math.max(v, p.s * Math.exp(-e * e)); }
      const m = merge[j]; S[o] = lerp(v, .55, m); E[o] = Math.min((W[i] - .35) * 1.2, lerp(Math.max((v - .3) * .9, (stop - d) * 2.2), .5, m)) - off * 2;   // 筋でない所は途中で止まる
      const v0 = lerp(.5 + .9 * v + .12 * Math.sin(a * 5 + seed) + .1 * Math.sin(a * 13 + seed * 2), 1, m), g = FLOOD.gravity * lerp(.35 + .65 * v, .7, m);
      TA[o] = .05 + rows[j] / rimLen * .07 * (j < lipN ? 1 : 0) + (j < lipN ? 0 : .07 + (Math.sqrt(v0 * v0 + 2 * g * d) - v0) / g);     // 先端がここに届く時刻
      PH[o] = 1.6 * Math.sin(a * 7 + seed) + 1.1 * Math.sin(a * 17 + d * 5);
    }
  }
  const geo = new THREE.BufferGeometry(), P = new Float32Array(N * 3), M = new Float32Array(N * 3), idx = [];
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR - 1; j++) { const a = i * NR + j, b = ((i + 1) % NA) * NR + j; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(M, 3));
  const ED = new Float32Array(N); geo.setAttribute('ed', new THREE.BufferAttribute(ED, 1));
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .5, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    s.vertexShader = 'attribute float ed;varying float vEd;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvEd=ed;');
    s.fragmentShader = 'varying float vEd;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vEd<0.)discard;');
  };
  const mesh = new THREE.Mesh(geo, milky(mat)); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false;
  const main = drips.filter(p => W[Math.round(p.a / 6.28319 * NA) % NA] > .6).sort((a, b) => b.s * b.w - a.s * a.w).slice(0, 9);

  return {
    mesh,
    update(t) {
      mesh.visible = t > 0; if (!mesh.visible) return;
      const { film, rivulet, wave, gush } = FLOOD;
      for (let i = 0, o = 0; i < NA; i++) for (let j = 0; j < NR; j++, o++) {
        const age = t - TA[o], ed = ED[o] = Math.min(age * 3, E[o]); let th = .001;
        if (ed > -.3) {
          const d = rows[j], flow = 1 - smooth(gush, gush + .7, t - .6 * TA[o]), k = LIPK[j];
          const w1 = Math.sin(d * 36 - t * 46 + PH[o]), w2 = Math.sin(d * 61 - t * 71 - PH[o] * 1.7), w = 1 + wave * (.65 * w1 + .35 * w2) * (1 - .8 * k) * (.45 + .55 * flow);
          const sheet = film * lerp(.55, 1, Math.max(flow, k * .75)), body = sheet + S[o] * rivulet * (.6 + .4 * flow) * (1 - k);
          th = .001 + body * w * Math.sqrt(clamp(ed / .16));      // 縁は表面張力で丸く
        }
        const c = o * 3; P[c] = B[c] + D[c] * th; P[c + 1] = B[c + 1] + D[c + 1] * th; P[c + 2] = B[c + 2] + D[c + 2] * th;
      }
      for (let i = 0; i < NA; i++) { const l = ((i + NA - 1) % NA) * NR, r = ((i + 1) % NA) * NR; for (let j = 0; j < NR; j++) {
        const a = (l + j) * 3, b = (r + j) * 3, u = (i * NR + Math.max(0, j - 1)) * 3, v = (i * NR + Math.min(NR - 1, j + 1)) * 3, c = (i * NR + j) * 3;
        const ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], bx = P[v] - P[u], by = P[v + 1] - P[u + 1], bz = P[v + 2] - P[u + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
        M[c] = x * s; M[c + 1] = y * s; M[c + 2] = z * s;
      } }
      geo.attributes.ed.needsUpdate = geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    },
    // 太い筋のいま流れ着いている先（しずくが離れる場所）。fall：空中へ落ちる器かどうか
    tip(t, out, fall) {
      const p = main[Math.random() * main.length | 0]; if (!p) return false;
      const i = Math.round((p.a + (Math.random() - .5) * .04) / 6.28319 * NA + NA) % NA, end = fall ? free : NR - 1; let j = lipN; while (j < end && TA[i * NR + j + 1] < t) j++;
      const c = (i * NR + j) * 3; if (t < TA[c / 3]) return false; out.set(P[c], P[c + 1], P[c + 2]); return j === end ? 2 : 1;
    },
  };
}
