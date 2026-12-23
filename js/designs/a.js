// 회지: 표지가 놓인 책장, 쪽을 넘겨 읽는 책  (모양은 css/a.css)
import { esc } from '../core/util.js';
import { cover, castText, pct } from '../data/books.js';
import { date, label, more, shelves } from '../views/shelf-kit.js';

export default {
  name: '회지',
  paged: true,
  shelf(list) {
    const cell = m => { const p = pct(m); return `<div class="cell"><button class="open" data-open="${esc(m.id)}" aria-label="${esc(m.title)} 읽기">${cover(m)}${p > 0 && p < 99 ? '<i class="rib"></i>' : ''}</button><div class="cp"><b>${esc(m.title)}</b><span>${esc((m.series && m.series + (m.no ? ' ' + m.no : '')) || m.rule || castText(m, 2))}</span><span>${esc(label(m) || date(m))}</span>${more(m)}</div></div>`; };
    return shelves(list).map(([n, a]) => `<section>${n ? `<h2>${esc(n)}</h2>` : ''}<div class="grid">${a.map(cell).join('')}</div></section>`).join('');
  },
};
