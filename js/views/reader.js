// 읽는 화면. 쪽 넘기기는 pager.js 에 맡기고, 여기서는 틀(제목·옆 칸·이전·다음)과 흘려 읽기를 맡는다.
import { $, esc, ls, toast } from '../core/util.js';
import { txt } from '../core/parser.js';
import { S, pref } from '../data/state.js';
import { bodyOf, save } from '../data/storage.js';
import { nameOf, posOf } from '../data/books.js';
import { DESIGNS } from '../designs/index.js';
import { chapters, rows, speakerCss } from './lines.js';
import { remember } from './progress.js';
import { closePages, openPages, showLine } from './pager.js';

export const paged = () => !!DESIGNS[pref.read].paged;
export const infoText = m => [m.series && m.series + (m.no ? ` ${m.no}` : ''), m.rule, m.date.replace(/-/g, '.')].filter(Boolean).join(', ');

/* ── 흘려 읽기 ── */
function flowHtml() { const r = rows(), o = []; for (let i = 0; i < r.length; i += 120) o.push(`<section class="ck">${r.slice(i, i + 120).join('')}</section>`); return o.join('') || '<p class="none">보이는 줄이 없어요. 숨긴 탭이나 인물을 다시 켜 주세요.</p>'; }
const topIndex = () => { const L = $('log').getBoundingClientRect(), x = L.left + L.width * .45, y0 = $('bar').offsetHeight + 14; for (let y = y0; y < y0 + 260; y += 18) { const e = document.elementsFromPoint(x, y).find(e => e.closest?.('#log .m')); if (e) return +e.closest('.m').dataset.i; } return -1; };
const elAt = i => { let b = null; for (const e of $('log').querySelectorAll('.ck .m')) { if (+e.dataset.i >= i) return e; b = e; } return b; };
const flash = e => e?.animate?.([{ background: '#ffd84a99' }, { background: '#ffd84a00' }], 1500);


// i 번째 줄로 간다. lit 이면 잠깐 밝힌다.
export function jump(i, lit) {
  const e = paged() ? showLine(i) : elAt(i); if (!e) return;
  if (!paged()) { let n = 0; const f = () => { e.scrollIntoView({ block: 'start' }); if (++n < 4) requestAnimationFrame(f); }; f(); }
  if (lit) flash(e);
}
let wait;
export function onScroll() {
  if (!S.cur || paged() || wait) return;
  $('act')?.remove();
  wait = setTimeout(() => {
    wait = 0; if (!S.cur || paged()) return;
    const n = S.cur.b.msgs.length, end = innerHeight + scrollY >= document.documentElement.scrollHeight - 160, i = end ? n - 1 : topIndex(); if (i < 0) return;
    $('prog').style.width = i / Math.max(1, n - 1) * 100 + '%'; remember(i); toc(i);
  }, 220);
}
const toc = i => { let on = -1; for (const [, k] of chapters()) if (k <= i) on = k; document.querySelectorAll('#side [data-j]').forEach(b => b.setAttribute('aria-current', +b.dataset.j === on)); };

// 지금 읽는 자리를 지키면서 다시 그린다
export function drawReader() {
  const { m, at = 0 } = S.cur, D = DESIGNS[pref.read], r = $('read');
  closePages(); $('spk').textContent = speakerCss(); $('bt').textContent = m.title; r.className = pref.read; r.style.setProperty('--fs', pref.fs + 'px');
  const toc_ = `<nav aria-label="장">${chapters().map(([x, i]) => `<button data-j="${i}">${esc(x.x)}</button>`).join('')}</nav>`;
  $('side').innerHTML = D.side ? D.side(m, toc_, infoText(m)) : ''; $('end').innerHTML = D.paged ? '' : around(m);
  if (D.paged) { openPages(); showLine(at); scrollTo(0, 0); return; }
  $('log').innerHTML = flowHtml(); toc(at); if (at > 0) jump(at); else scrollTo(0, 0);
}
function around(m) { // 같은 시리즈의 앞뒤 책
  const se = m.series ? S.logs.filter(x => x.series === m.series).sort((a, b) => a.no - b.no || a.at - b.at) : [], i = se.indexOf(m), prev = i > 0 && se[i - 1], next = i >= 0 && se[i + 1];
  return `${prev ? `<button class="btn" data-open="${esc(prev.id)}">이전: ${esc(prev.title)}</button>` : ''}${next ? `<button class="btn p" data-open="${esc(next.id)}">다음: ${esc(next.title)}</button>` : ''}<button class="btn" data-home>책장으로</button>`;
}
export async function openLog(m, at) {
  let b; try { b = await bodyOf(m); } catch { toast(m.bn ? '본문을 받지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.' : '이 책의 본문을 불러오지 못했어요.'); return false; }
  S.cur = { m, b, off: new Set(ls.get('off:' + m.id, [])), at: 0 };
  const p = posOf(m), go = at ?? (p && p.i > 3 && p.i < p.n - 2 ? p.i : 0); S.cur.at = go;
  if (!m.sample) ls.set('last', m.id);
  return { go, back: at === undefined && go > 0 };
}
export function toggleMark(i) {
  const M = S.cur.m, k = M.marks.findIndex(x => x.i === i);
  if (k >= 0) M.marks.splice(k, 1); else { const m = S.cur.b.msgs[i], t = txt(m.x) || (m.d ? m.d.map(r => [r.l, r.r].join(' ')).join(' ') : '') || '책갈피'; M.marks.push({ i, l: (m.s >= 0 ? nameOf(M.chars[m.s]) + ': ' : '') + t.replace(/\s+/g, ' ').slice(0, 40) }); }
  $('log').querySelectorAll(`[data-i="${i}"]`).forEach(e => e.classList.toggle('mk', k < 0)); save(M); toast(k < 0 ? '책갈피를 꽂았어요.' : '책갈피를 뺐어요.');
}
