import { paintMat, art } from './layers.js';
import { canvas, toTexture } from './textures.js';
// 結果画面の「注いで戻してを高速で繰り返す原画」。動くのは切り抜いた人物と壺、牛乳だけ。
// 壁・鉢・机・青い水差しは、原画をそのまま出すので動かない。

const PERIOD = 0.36;                // 注ぐ→戻す 1往復の秒数（小さいほど速い）
const BACK = 0.42, POUR = -0.2;     // 戻したとき／注いだときの壺の傾き（ラジアン）
const NOD = 0.05;                  // 頭の振れ幅

// 人物より手前にある物（鉢・パン・机）の範囲。座標はすべて原画の画素（1920×2153、左上原点）
const FRONT = [0, 1296, 560, 1296, 600, 1295, 640, 1302, 683, 1301, 760, 1294, 800, 1291, 830, 1299, 846, 1319, 856, 1347, 872, 1357, 889, 1395, 903, 1409, 922, 1442, 950, 1468, 980, 1481, 985, 1530, 985, 2153, 0, 2153];
const frontMask = () => toTexture(canvas(960, 1076, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 960, 1076); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < FRONT.length; i += 2) g.lineTo(FRONT[i] / 2, FRONT[i + 1] / 2); g.fill(); }));

const HEAD = /* glsl */`uniform sampler2D tMaid,tBg,tFront; uniform float uA,uF,uN;
  vec2 rot(vec2 p,vec2 c,float a){p-=c;float s=sin(a),k=cos(a);return vec2(p.x*k-p.y*s,p.x*s+p.y*k)+c;}
  float hh(float n){return fract(sin(n*91.7)*4373.5);}
  vec4 maidAt(vec2 p){vec2 q=vec2((p.x-540.)/900.,1.-(p.y-310.)/2100.);vec4 c=texture2D(tMaid,clamp(q,0.,1.));c.a*=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);return c;}`;
const BODY = /* glsl */`
  { vec2 Q=vec2(u.x*1920.,(1.-u.y)*2153.),P=Q; vec3 still=c.rgb;
    float wh=1.-smoothstep(.75,1.75,length((P-vec2(1110.,480.))/vec2(190.,210.)));
    P=mix(P,rot(P,vec2(1130.,700.),-uN),wh);
    float wj=1.-smoothstep(.8,2.05,length((P-vec2(665.,1130.))/vec2(150.,170.)));
    P=mix(P,rot(P,vec2(770.,1125.),-uA),wj);
    // 人物が元いた場所だけ、壁を補った背景に差し替える
    float a0=0.; for(int i=0;i<8;i++){float a=float(i)*.7854;a0=max(a0,maidAt(Q+vec2(cos(a),sin(a))*5.).a);}
    vec3 back=mix(still,texture2D(tBg,vec2((Q.x+520.)/3200.,1.-Q.y/2153.)).rgb,a0);
    float front=smoothstep(.3,.7,texture2D(tFront,u).g); vec4 m=maidAt(P);
    // 鉢の縁に描かれた元の牛乳の筋を消しておく（下で描き直す）
    vec3 bowl=mix(still,texture2D(map,u+vec2(24./1920.,0.)).rgb,(1.-smoothstep(9.,14.,abs(Q.x-646.)))*step(1290.,Q.y)*(1.-smoothstep(1346.,1352.,Q.y)));
    vec3 k=mix(mix(back,m.rgb,m.a),bowl,front);
    c.rgb=mix(still,k,smoothstep(0.,.05,max(max(wj,wh),front*(1.-smoothstep(12.,20.,abs(Q.x-646.))))));
    // 牛乳：注ぎ口から鉢へ。色と筆あとは原画の牛乳から写す
    vec2 L=rot(vec2(647.,1240.),vec2(770.,1125.),uA); float h=clamp((Q.y-L.y)/(1343.-L.y),0.,1.),cx=mix(L.x,646.,sqrt(h))+2.*sin(Q.y*.07-uT*15.)*h;
    float W=mix(.2,3.4,uF)*(1.25-.45*h),d=(Q.x-cx)/W; vec3 mk=texture2D(map,vec2((646.+clamp(d,-6.,6.))/1920.,1.-mix(1250.,1336.,h)/2153.)).rgb;
    float on=(1.-smoothstep(3.6,5.4,abs(d)))*step(L.y,Q.y)*(1.-smoothstep(1340.,1347.,Q.y))*smoothstep(.12,.35,uF);
    mk=mix(vec3(.72,.65,.55),max(mk,vec3(.6,.53,.43)),1.-abs(d)*.14)*(1.+.16*sin(Q.y*.17-uT*20.)); c.rgb=mix(c.rgb,min(mk,vec3(.95,.9,.8)),on);
    for(int i=0;i<7;i++){float f=float(i),a=uT*2.6+f/7.,q=fract(a),n=floor(a)+f*17.;
      vec2 o=vec2(647.+(hh(n)-.5)*190.*q,1334.-(50.+90.*hh(n+3.))*4.*q*(1.-q));float r=(4.+4.*hh(n+7.))*(1.-.4*q);
      c.rgb=mix(c.rgb,vec3(.84,.78,.67)*(.8+.2*hh(n+5.)),1.-smoothstep(r-1.5,r+1.5,length(Q-o))); } }`;

export function livingPainting(map) {
  const m = paintMat(map, { head: HEAD, extra: BODY }), u = m.uniforms;
  Object.assign(u, { tMaid: { value: art.maid }, tBg: { value: art.bg }, tFront: { value: frontMask() }, uA: { value: 0 }, uF: { value: 0 }, uN: { value: 0 } });
  m.userData.tick = (t, calm) => {
    const w = t / (calm ? PERIOD * 5 : PERIOD) * Math.PI * 2, k = .5 - .5 * Math.cos(w), f = .5 - .5 * Math.cos(w - .5);   // 牛乳は壺より少し遅れて出る
    u.uA.value = BACK + (POUR - BACK) * k; u.uF.value = f; u.uN.value = NOD * (k - .5); u.uT.value = t;
  };
  return m;
}
