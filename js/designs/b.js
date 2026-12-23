// 메신저: 멈춘 자리의 대사와 목록, 말풍선  (모양은 css/b.css)
import { esc } from '../core/util.js';
import { S } from '../data/state.js';
import { castText, pct, photo, posOf } from '../data/books.js';
import { label, more, reading, shelves } from '../views/shelf-kit.js';

export default {
  name: '메신저',
  shelf(list, all) {
    const r = !S.q && !S.tag && reading(all), p = r && posOf(r);
    const row = m => `<div class="row"><button class="open" data-open="${esc(m.id)}"><img src="${esc(photo(m))}" alt="" loading="lazy"><span class="tt"><b>${esc(m.title)}</b><span>${esc(castText(m))}</span></span><em>${esc(label(m))}</em></button>${more(m)}</div>`;
    return (r ? `<div class="hero"><p class="q">${p.q ? `“${esc(p.q)}”` : esc(r.title)}</p><div><button class="btn p" data-open="${esc(r.id)}">이어 읽기</button><span>${esc(r.title)}, ${pct(r)}%까지 읽었어요</span></div></div>` : '')
      + shelves(list).map(([n, a]) => `<section><h2>${esc(n || '모든 로그')}</h2>${a.map(row).join('')}</section>`).join('');
  },
};
