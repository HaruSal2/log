// 책장 화면: 거르기·찾기. 책이 놓이는 모양은 designs/ 가 그린다.
import { $, esc, num } from '../core/util.js';
import { txt } from '../core/parser.js';
import { S, pref } from '../data/state.js';
import { bodyOf } from '../data/storage.js';
import { acct } from '../data/sync.js';
import { nameOf, sample } from '../data/books.js';
import { DESIGNS } from '../designs/index.js';

// 로그가 지금 어디에 있는지 한마디 (책장 아래와 계정 창)
export function whereText() {
  const { uid, state, left, big } = acct, n = left - big.length;
  if (!uid) return '로그는 이 브라우저 안에만 저장돼요. 로그인하면 계정에 저장돼서 다른 기기에서도 볼 수 있어요.';
  if (state === 'out') return '로그인이 풀렸어요. 다시 로그인하면 이어서 저장돼요. 그동안 고친 것은 이 기기에 남아 있어요.';
  if (state === 'full') return '오늘 쓸 수 있는 서버 용량이 다 찼어요. 고친 것은 이 기기에 저장했고, 나중에 다시 올려요.';
  if (state === 'deny') return '서버가 저장을 받아 주지 않았어요. 고친 것은 이 기기에 저장해 뒀어요.';
  if (state === 'net') return '서버에 연결하지 못했어요. 고친 것은 이 기기에 저장했고, 연결되면 올려요.';
  if (n > 0) return `계정에 저장하는 중이에요. ${num(n)}권 남았어요.`;
  if (state === 'busy') return '계정과 맞추는 중이에요.';
  return '모두 계정에 저장돼 있어요. 다른 기기에서도 같은 계정으로 로그인하면 보여요.' + (big.length ? ` ${num(big.length)}권은 너무 크거나 본문이 없어서 이 기기에만 있어요.` : '');
}
export function drawAccount() { $('acBtn').textContent = acct.uid ? '내 계정' : '로그인'; $('where').textContent = whereText(); $('safari').hidden = !!acct.uid || !SAFARI; }
const SAFARI = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);

const add = '<button class="add" data-add>로그 넣기</button>';

function filtered() {
  const q = S.q.trim().toLowerCase();
  return S.logs.filter(m => (!S.tag || [m.series, m.rule, ...m.tags].includes(S.tag)) && (!q || [m.title, m.series, m.rule, m.memo, ...m.tags, ...m.chars.map(nameOf)].join(' ').toLowerCase().includes(q)));
}
export function drawLibrary() {
  const all = S.logs, list = filtered(), d = pref.lib;
  $('count').textContent = all.length ? `${num(all.length)}권, ${num(all.reduce((s, m) => s + m.count, 0))}줄` : '';
  $('backup').hidden = !all.length; drawAccount();
  const tags = [...new Set(all.flatMap(m => [m.series, m.rule, ...m.tags]).filter(Boolean))];
  if (S.tag && !tags.includes(S.tag)) S.tag = '';
  $('chips').hidden = tags.length < 2;
  $('chips').innerHTML = ['', ...tags].map(t => `<button data-tag="${esc(t)}" aria-pressed="${t === S.tag}">${esc(t || '전체')}</button>`).join('');
  $('shelves').className = 'sh ' + d;
  $('shelves').innerHTML = !all.length
    ? DESIGNS[d].shelf([sample], []) + `<div class="empty"><p>코코포리아나 Roll20에서 받은 로그 HTML을 넣으면 여기에 모여요. 이 창에 끌어다 놓아도 돼요.</p>${add}</div>`
    : list.length ? DESIGNS[d].shelf(list, all) : '<div class="empty"><p>찾는 책이 없어요. 본문에 있는 말이라면 ‘본문에서 찾기’를 눌러 보세요.</p></div>';
}

export const highlight = (s, q) => {
  const i = s.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return esc(s.slice(0, 80));
  const a = Math.max(0, i - 26);
  return (a ? '…' : '') + esc(s.slice(a, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length, i + q.length + 60));
};
// 책장 전체 본문에서 찾기
export async function deepSearch() {
  const q = S.q.trim(), box = $('found'); if (q.length < 2) { box.hidden = false; box.innerHTML = '<p>두 글자 이상 적어 주세요.</p>'; return; }
  box.hidden = false; box.innerHTML = '<p>본문을 넘겨 보는 중이에요</p>'; let out = '';
  for (const m of S.logs.length ? S.logs : [sample]) {
    let b; try { b = await bodyOf(m); } catch { continue; }
    const h = []; b.msgs.forEach((x, i) => { if (txt(x.x).toLowerCase().includes(q.toLowerCase())) h.push(i); });
    if (h.length) out += `<h3>${esc(m.title)} <small>${num(h.length)}곳</small></h3>` + h.slice(0, 8).map(i => `<button class="hit" data-open="${esc(m.id)}" data-at="${i}">${b.msgs[i].s >= 0 ? `<b>${esc(nameOf(m.chars[b.msgs[i].s]))}</b>` : ''}${highlight(txt(b.msgs[i].x), q)}</button>`).join('') + (h.length > 8 ? `<p>나머지 ${num(h.length - 8)}곳은 책을 열고 ‘찾기’에서 볼 수 있어요.</p>` : '');
  }
  if (S.q.trim() === q) box.innerHTML = out || `<p>‘${esc(q)}’가 나오는 로그가 없어요.</p>`;
}
