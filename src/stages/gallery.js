import * as THREE from 'three';
import { mesh, framed, dust } from '../props.js';
import { oilMat } from '../textures.js';
import { livingPainting } from '../living.js';
// タイトルとリザルトの背景：美術館の壁

export function gallery(painting) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.PlaneGeometry(40, 24), oilMat('#39424a', { n: 900, varL: 0.02, varH: 0.01, repeat: [7, 4] }), 0, 0, 0, { cast: false }));
  const f = framed(painting, 2.2), pic = f.userData.pic, still = pic.material, living = livingPainting(painting.texture); f.position.set(0, 0.1, 0.06); g.add(f);
  const d = dust(60, [-3, 3, -2, 2, 0.4, 3], '#ffdca0', 0.012); g.add(d);
  return {
    group: g, pic: f,
    mood: { key: '#ffe2b4', keyI: 3.4, keyPos: [-2.6, 4.6, 5], hemi: ['#a9bccc', '#3a2c20', 0.75], exposure: 0.95 },
    // 結果画面では、同じ絵が注ぎ続ける
    live(on) { pic.material = on ? living : still; },
    update(dt, t, s) { d.tick(t); if (pic.material === living) living.userData.tick(t, s?.s3d?.calm); },
  };
}
