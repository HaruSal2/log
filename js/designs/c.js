// 극장: 커다란 그림 한 장과 세션 카드, 왼쪽에 그림이 서 있는 화면  (모양은 css/c.css)
import { esc } from '../core/util.js';
import { S } from '../data/state.js';
import { castText, longestWord, pct, photo, posOf } from '../data/books.js';
import { label, more, newest, reading, shelves } from '../views/shelf-kit.js';

const firstLines = s => { const a = s.match(/[^.?!…]+[.?!…]+[”"’']?\s*/g) || [s]; let o = ''; for (const x of a) { if (o && (o + x).length > 84) break; o += x; } return o.slice(0, 120).trim(); };

export default {
  name: '극장',
  shelf(list, all) {
    const top = !S.q && !S.tag && (reading(all) || [...list].sort(newest)[0]), p = top && pct(top);
    const card = m => `<div class="card2"><button class="open" data-open="${esc(m.id)}"><span class="im" style="--p:${pct(m)}%"><img src="${esc(photo(m))}" alt="" loading="lazy"><b>${esc(m.title)}</b></span></button><div class="cp"><span>${esc([castText(m, 2), label(m)].filter(Boolean).join(', '))}</span>${more(m)}</div></div>`;
    return (top ? `<div class="hero"><img src="${esc(photo(top))}" alt=""><div><h2 style="--n:${Math.max(longestWord(top.title), Math.min(9, top.title.length))}">${esc(top.title)}</h2><p>${esc(top.memo || firstLines(top.ex))}</p><button class="btn p" data-open="${esc(top.id)}">${p > 0 && p < 99 ? `${esc(posOf(top).h || p + '%')}부터 이어 읽기` : '읽기'}</button></div></div>` : '')
      + shelves(list).map(([n, a]) => `<section><h3>${esc(n || '모든 로그')}</h3><div class="cards${n && n !== '그 밖의 로그' ? ' line' : ''}">${a.map(card).join('')}</div></section>`).join('');
  },
  side: (m, toc, info, img = photo(m)) => `<img src="${esc(img)}" alt=""><div><h1 style="--n:${longestWord(m.title)}">${esc(m.title)}</h1><p>${esc(info)}</p>${toc}</div>`,
};
