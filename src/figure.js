import * as THREE from 'three';
import { art, layer, toWorld, LIFT } from './layers.js';
// 原画の女。切り抜きを頂点シェーダーでやわらかく変形し、ピッチャーを傾け、呼吸させる

const Z = -0.78, JUG = [665, 1150], PIVOT = [770, 1125], LIP_PX = [648, 1238], REST = 0.3;
export const LIP = new THREE.Vector3();       // 注ぎ口の世界座標（毎フレーム更新）

const WARP = /* glsl */`
  float wj=1.-smoothstep(.8,2.05,length((px-vec2(${JUG[0]}.,${JUG[1]}.))/vec2(150.,170.)));
  o=mix(o,rot(px,vec2(${PIVOT[0]}.,${PIVOT[1]}.),(1.-uTilt)*${REST}+sin(uT*47.)*.006*uEx),wj);
  o.y+=wj*(1.-uTilt)*16.;
  float wh=1.-smoothstep(.75,1.75,length((px-vec2(1110.,480.))/vec2(190.,210.)));
  o=mix(o,rot(px,vec2(1130.,700.),sin(uT*.7)*.012-.05*uEx-.02*uTilt),wh);
  float wb=1.-smoothstep(700.,1500.,px.y); o.y+=sin(uT*1.3)*3.2*wb; o.x+=sin(uT*.6)*2.*wb;`;

export class Milkmaid {
  constructor() {
    this.group = new THREE.Group();
    const m = this.mesh = layer(art.maid, [540, 310, 900, 2100], Z, { lift: LIFT, order: -3, seg: 44, warp: WARP }); this.group.add(m);
    const a = toWorld(700, 900, Z), dx = toWorld(701, 900, Z).sub(a), dy = toWorld(700, 901, Z).sub(a), u = this.u = m.material.uniforms; u.uDx.value.copy(dx); u.uDy.value.copy(dy);
    m.castShadow = true; m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: art.maid, alphaTest: .5, side: THREE.DoubleSide });
    this.pose(0, 0);
  }
  light(tint = '#ffffff', amb = '#000000') { this.u.uTint.value.set(tint).multiplyScalar(this.gain || 1); this.u.uAmb.value.set(amb); }
  pose(tilt, t, excite = 0) {
    const e = tilt * tilt * (3 - 2 * tilt), over = e * 1.12; this.u.uTilt.value = over; this.u.uT.value = t; this.u.uEx.value = excite;
    const a = (1 - over) * REST + Math.sin(t * 47) * .006 * excite, x = LIP_PX[0] - PIVOT[0], y = LIP_PX[1] - PIVOT[1], c = Math.cos(a), s = Math.sin(a), wb = 1 - THREE.MathUtils.smoothstep(LIP_PX[1], 700, 1500);
    toWorld(x * c - y * s + PIVOT[0] + Math.sin(t * .6) * 2 * wb, x * s + y * c + PIVOT[1] + (1 - over) * 16 + Math.sin(t * 1.3) * 3.2 * wb - LIFT, Z + .03, LIP);
  }
}
