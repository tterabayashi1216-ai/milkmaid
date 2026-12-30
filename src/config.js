// ゲームバランスの調整はここだけ触ればOK
export const TITLE = 'マジぎりぎりまで牛乳を注ぐ女';

export const RULES = {
  god: 0.005,      // フチまで残り 0.5% 以内
  perfect: 0.03,
  great: 0.10,
  minFill: 0.30,   // これ未満で離しても判定せず、注ぎ足せる
  overPenalty: 0.2,
  stageMax: 2500,  // 1ステージの満点（4ステージで 10,000）
};

export const LABEL = {
  GOD: '表面張力の神', PERFECT: 'マジぎりぎり！', GREAT: 'いい感じ', GOOD: 'まだ入る', OVER: '大洪水',
};

export const RANKS = [
  [9200, 'S', 'マジぎりぎりの巨匠'],
  [7500, 'A', 'デルフトの名手'],
  [5000, 'B', '台所の実力者'],
  [2500, 'C', '注ぎの見習い'],
  [-1e9, 'D', '床を拭く人'],
];

export function judge(fill) {
  const r = 1 - fill;
  if (r < 0) return { kind: 'OVER', ratio: -RULES.overPenalty };
  if (r <= RULES.god) return { kind: 'GOD', ratio: 1 };
  if (r <= RULES.perfect) return { kind: 'PERFECT', ratio: 0.99 - 0.09 * (r / RULES.perfect) };
  if (r <= RULES.great) return { kind: 'GREAT', ratio: 0.85 - 0.25 * ((r - RULES.perfect) / (RULES.great - RULES.perfect)) };
  return { kind: 'GOOD', ratio: Math.max(0.05, 0.5 * (1 - (r - RULES.great) / 0.6)) };
}

export const rankOf = total => RANKS.find(([min]) => total >= min);

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
