import { TITLE, LABEL, rankOf } from './config.js';
import { STAGES } from './stages/index.js';
const $ = id => document.getElementById(id), fmt = n => Math.round(n).toLocaleString('en-US').replace('-', '−');

export class UI {
  constructor() { this.shown = 0; this.goal = 0; }
  title(on) { $('title').hidden = false; $('title').classList.toggle('out', !on); clearTimeout(this.tt); if (!on) this.tt = setTimeout(() => $('title').hidden = true, 500); }
  ready() { $('start').disabled = false; }
  hud(on) { $('hud').hidden = !on; }
  hint(on) { $('hint').classList.toggle('off', !on); }
  stage(s) { $('hud-num').textContent = s.num; $('hud-name').textContent = s.name; }
  card(s) { const c = $('card'); $('card-num').textContent = s.num; $('card-name').textContent = s.name; $('card-sub').textContent = s.sub; c.hidden = true; void c.offsetWidth; c.hidden = false; clearTimeout(this.ct); this.ct = setTimeout(() => c.hidden = true, 1750); }
  score(n, snap) { this.goal = n; if (snap) this.shown = n; }
  tick(dt, fill, air) {
    this.shown += (this.goal - this.shown) * Math.min(1, dt * 9); if (Math.abs(this.goal - this.shown) < 1) this.shown = this.goal; const s = fmt(this.shown); if (s !== this.ls) $('hud-score').textContent = this.ls = s;
    const h = Math.min(1.04, fill) * 100, a = Math.min(1.04, fill + air) * 100; $('g-milk').style.height = h + '%'; $('g-air').style.height = a + '%'; $('g-milk').parentNode.classList.toggle('near', fill + air > .85 && fill < 1);
  }
  verdict(kind, fill, pts) {
    const v = $('verdict'), t = LABEL[kind]; v.className = kind; v.style.setProperty('--fs', Math.min(17, 86 / t.length) + 'vw');
    const r = (1 - fill) * 100, line = kind === 'OVER' ? `フチを越えた　−${fmt(-pts)}` : `フチまで ${r < 1 ? r.toFixed(2) : r.toFixed(1)}%　+${fmt(pts)}`;
    v.replaceChildren(Object.assign(document.createElement('b'), { textContent: t }), Object.assign(document.createElement('small'), { textContent: line }));
  }
  soft(text) { const v = $('verdict'); v.className = 'soft'; v.replaceChildren(Object.assign(document.createElement('b'), { textContent: text })); }
  clear() { $('verdict').className = ''; $('verdict').replaceChildren(); }
  result(total, rows) {
    const [, rank, name] = rankOf(total); $('r-total').textContent = fmt(total); $('r-rank').textContent = rank; $('r-title').textContent = name;
    $('r-list').replaceChildren(...rows.map(r => {
      const S = STAGES[r.si], li = document.createElement('li'); li.className = r.kind + (r.vi ? ' sub' : '');
      for (const [tag, tx] of [['i', r.vi ? '' : S.num], ['b', r.vi ? '' : S.name], ['small', S.items[r.vi]], ['span', LABEL[r.kind]], ['em', fmt(r.pts)]]) li.append(Object.assign(document.createElement(tag), { textContent: tx }));
      return li;
    }));
    let best = -Infinity; try { best = +(localStorage.getItem('melkmeid.best') ?? -Infinity); if (total > best) localStorage.setItem('melkmeid.best', total); } catch { }
    $('r-best').textContent = best === -Infinity ? '' : total > best ? '自己ベスト更新' : `自己ベスト ${fmt(best)}`;
    const text = `「${TITLE}」\n${fmt(total)}点／ランク${rank}「${name}」\n${STAGES.map((S, i) => `${S.name}：${rows.filter(r => r.si === i).map(r => LABEL[r.kind]).join('・')}`).join('\n')}\n`;
    $('share').href = 'https://x.com/intent/post?' + new URLSearchParams({ text, url: location.origin + location.pathname });
    $('result').hidden = false; $('result').classList.remove('out');
  }
  hideResult() { $('result').hidden = true; }
}
