// 디자인마다 다른 책장이 같이 쓰는 조각들
import { esc, ls } from '../core/util.js';
import { pct, readText } from '../data/books.js';

export const date = m => esc(m.date.replace(/-/g, '.'));
export const newest = (a, b) => (b.date || '').localeCompare(a.date || '') || b.at - a.at;
const inOrder = (a, b) => a.no - b.no || a.at - b.at;
export const more = m => m.sample ? '' : `<button class="more" data-edit="${esc(m.id)}" aria-label="${esc(m.title)} 책 정보">⋮</button>`;
export const label = m => m.sample ? '견본' : readText(m);

// [[시리즈 이름, 책들], …] 두 권 이상인 시리즈가 먼저, 나머지는 한데 모아 마지막
export function shelves(list) {
  const g = new Map(); const n = {}; for (const m of list) n[m.series] = (n[m.series] || 0) + 1;
  for (const m of list) { const k = n[m.series] > 1 ? m.series : ''; (g.get(k) || g.set(k, []).get(k)).push(m); }
  const s = [...g].filter(([n]) => n).map(([n, a]) => [n, a.sort(inOrder)]).sort((a, b) => Math.max(...b[1].map(m => m.at)) - Math.max(...a[1].map(m => m.at)));
  if (g.has('')) s.push([s.length ? '그 밖의 로그' : '', g.get('').sort(newest)]);
  return s;
}
// 읽다 만 책 (가장 최근 것)
export const reading = list => { const m = list.find(m => m.id === ls.get('last', '')); return m && pct(m) < 99 ? m : null; };
