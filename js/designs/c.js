// 극장: 영화가 시작할 때 뜨는 제목 화면. 낮은 색으로 칠한 화면에 제목과 출연만 적는다  (모양은 css/c.css)
// 책 정보에서 그림을 넣은 책은 그 그림이 화면이 되고, 제목은 그림을 가리지 않게 아래에 적는다.
import { esc, hash, safeImg } from '../core/util.js';
import { S } from '../data/state.js';
import { autoCover, castText, pct, posOf } from '../data/books.js';
import { date, label, more, newest, reading, shelves } from '../views/shelf-kit.js';

// 너비 w, 높이 h 안에 낱말을 끊지 않고 들어가는 가장 큰 글씨 (화면 너비의 %)
const wide = s => [...s].reduce((n, c) => n + (c > '\u1100' ? .93 : .58), 0);
function fit(title, w, h, max) {
  const words = title.split(/\s+/).map(wide);
  for (let s = max; s > 4; s -= .5) {
    let lines = 1, x = 0; for (const n of words) { if (x && x + .26 + n > w / s) { lines++; x = n; } else x += (x ? .26 : 0) + n; }
    if (Math.max(...words) <= w / s && lines * 1.12 * s <= h) return s;
  }
  return 4;
}
// 상영관에 어울리게 낮춘 잉크 색. 순서는 books.js 의 INK 와 같다 [바탕, 글씨]
const TONE = [['#27407a', '#f3f1ec'], ['#d8d3c8', '#2a2521'], ['#2f5a4a', '#f3f1ec'], ['#232a45', '#f3f1ec'], ['#566a85', '#ffffff'], ['#cfab5e', '#221a08'], ['#d6a3a8', '#33131a'], ['#6e2430', '#f7ece6']];
// 제목 화면. 글씨 크기는 보통(16:9)과 넓은 화면(--w) 둘을 적어 두고 css 가 고른다
function screen(m, tag = 'b') {
  const up = safeImg(m.cover); if (up) return `<span class="tc im"><img src="${esc(up)}" alt="" loading="lazy"></span>`;
  const cv = m.cv || autoCover(hash(m.title)), [k, f] = TONE[cv.p] || TONE[0], low = [0, 3].includes(cv.l), big = cv.l === 5 ? 10 : cv.l === 4 ? 6.5 : 8.5;
  return `<span class="tc${low ? ' low' : ''}" style="--k:${k};--f:${f};--n:${fit(m.title, 80, 30, big)}cqw;--w:${fit(m.title, 76, 20, big * .62)}cqw"><${tag}>${esc(m.title)}</${tag}><small>${esc(castText(m, 3))}</small></span>`;
}
const firstLines = s => { const a = s.match(/[^.?!…]+[.?!…]+[”"’']?\s*/g) || [s]; let o = ''; for (const x of a) { if (o && (o + x).length > 84) break; o += x; } return o.slice(0, 120).trim(); };

export default {
  name: '극장',
  shelf(list, all) {
    const top = !S.q && !S.tag && (reading(all) || [...list].sort(newest)[0]), p = top && pct(top);
    const card = m => `<div class="card2"><button class="open" data-open="${esc(m.id)}" aria-label="${esc(m.title)} 읽기">${screen(m)}<i class="pg" style="--p:${pct(m)}%"></i></button><div class="cp"><span>${safeImg(m.cover) ? `<b>${esc(m.title)}</b>` : ''}${[safeImg(m.cover) && esc(castText(m, 2)), esc(m.rule), date(m), label(m)].filter(Boolean).join(', ')}</span>${more(m)}</div></div>`;
    const hero = top ? `<div class="hero"><button class="open" data-open="${esc(top.id)}" aria-label="${esc(top.title)} 읽기">${screen(top, 'strong')}</button><div class="now"><div>${safeImg(top.cover) ? `<h2>${esc(top.title)}</h2>` : ''}<p>${esc(top.memo || firstLines(top.ex))}</p></div><button class="btn p" data-open="${esc(top.id)}">${p > 0 && p < 99 ? `${esc(posOf(top).h || p + '%')}부터 이어 읽기` : '읽기'}</button>${more(top)}</div></div>` : '';
    // 맨 위에 크게 걸린 책은 아래 목록에서 뺀다 (시리즈 줄에는 순서가 보이게 남긴다)
    const rest = shelves(list).map(([n, a]) => { const line = n && n !== '그 밖의 로그'; return [n, line ? a : a.filter(m => m !== top), line]; }).filter(([, a]) => a.length);
    return hero + rest.map(([n, a, line]) => `<section>${n ? `<h3>${esc(n)}</h3>` : ''}<div class="cards${line ? ' line' : ''}">${a.map(card).join('')}</div></section>`).join('');
  },
  side: (m, toc, info) => `${screen(m, 'h1')}<div class="inf">${safeImg(m.cover) ? `<h1>${esc(m.title)}</h1>` : ''}<p>${esc(info)}</p></div>`,
};
