// 대본: 제목이 줄지어 선 목록, 형광펜 그은 대본  (모양은 css/d.css)
import { esc } from '../core/util.js';
import { castText, pct, readText } from '../data/books.js';
import { date, more, shelves } from '../views/shelf-kit.js';

export default {
  name: '대본',
  shelf(list) {
    const row = m => { const p = pct(m); return `<div class="row"><button class="open" data-open="${esc(m.id)}"><span class="dt">${m.sample ? '견본' : date(m)}</span><b><mark class="${p > 0 && p < 99 ? 'on' : ''}">${esc(m.title)}</mark></b><span class="ct">${esc(castText(m))}</span><span class="ru">${esc(m.rule)}</span><em>${m.sample ? '' : esc(readText(m) || '안 읽음')}</em></button>${more(m)}</div>`; };
    return shelves(list).map(([n, a]) => `<section>${n ? `<h2>${esc(n)}</h2>` : ''}<div class="tb">${a.map(row).join('')}</div></section>`).join('');
  },
  side: (m, toc, info) => `<h1>${esc(m.title)}</h1>${toc}<p>${esc([castText(m, 4), info].filter(Boolean).join('\n'))}</p>`,
};
