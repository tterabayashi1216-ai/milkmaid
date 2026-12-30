import * as THREE from 'three';
import { mesh, dust } from '../props.js';
import { oilMat, shaft } from '../textures.js';
import { art, layer } from '../layers.js';
// 台所：原画そのもの。壁・机・水差しを奥行きの違う板に分けて並べる

// 原画の左端より外（横長の画面だけに見える）は、壁が影に沈んでいくように暗くする
const SHADE = 'c.rgb*=mix(.3,1.,smoothstep(-700.,60.,vPx.x));';
export function kitchen() {
  const g = new THREE.Group();
  g.add(layer(art.bg, [-520, 0, 3200, 2153], -3.2, { order: -6, view: [-1400, -500, 6400, 3200], opaque: true, uvWarp: 'if(u.x<.17)u.x=.34-u.x;', extra: SHADE }));
  g.add(layer(art.tankard, [292, 1206, 230, 206], -.35, { order: -2 }));
  g.add(layer(art.table, [-400, 1350, 1560, 1000], .8, { order: 2, extra: SHADE }));
  // 鉢の下にだけ見える机の面（本物の影を受ける）
  g.add(mesh(new THREE.PlaneGeometry(3.1, 1.42), oilMat('#1d3231', { n: 700, varL: .05, varH: .02 }, { roughness: 1 }), -.5, -.005, .1, { r: [-Math.PI / 2, 0, 0], cast: false }));
  const shafts = [];
  for (let i = 0; i < 4; i++) { const m = mesh(new THREE.PlaneGeometry(1.5, 9), new THREE.MeshBasicMaterial({ map: shaft, color: '#ffe9b8', transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, side: 2 }), -.9 + i * .35, 2.5 - i * .15, -2.6 + i * .5, { r: [0, 0, .98 + i * .03], cast: false, recv: false }); m.renderOrder = -5; shafts.push(m); g.add(m); }
  const d = dust(170, [-3, 4, 0, 5.4, -2, 2], '#ffe6b0', .02); d.renderOrder = 3; g.add(d);
  return {
    group: g, hasPuddle: true, frame: 'kitchen',
    mood: { key: '#ffedcb', keyI: 3.6, keyPos: [-4.6, 5.6, 4.4], hemi: ['#c3cdd2', '#5b4632', 1.0], exposure: .8, shadow: 2.6 },
    maid: ['#ffffff', '#000000'],
    update(dt, t) { d.tick(t); shafts.forEach((s, i) => s.material.opacity = .09 + .04 * Math.sin(t * .5 + i * 1.7)); },
  };
}
